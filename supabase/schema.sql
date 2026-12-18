-- Tuition LMS: tables and access rules.
-- Run once in a NEW Supabase project: SQL Editor > New query > paste > Run.
--
-- Who can do what:
--   Teacher  everything
--   Parent   reads their own children, those children's tasks and results,
--            and hands in work for their own children
--   Others   nothing

create schema if not exists private;

-- Tables ---------------------------------------------------------------

-- Anyone listed here is a teacher. Everyone else who signs in is a parent.
-- Rows are added by hand in the Supabase dashboard, never from the app.
create table public.teachers (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(first_name) between 1 and 40),
  grade int not null check (grade between 1 and 12),
  avatar text not null,
  -- Keeps brothers and sisters out of each other's work. It is not a password:
  -- the parent's sign-in is what protects the data.
  pin text not null check (pin ~ '^[0-9]{4}$')
);

-- Links a child to the email a parent signs in with. A child can have several.
create table public.guardians (
  student_id uuid not null references public.students (id) on delete cascade,
  email text not null check (email = lower(email)),
  primary key (student_id, email)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lesson', 'quiz', 'homework')),
  grade int not null check (grade between 1 and 12),
  subject text not null check (subject in ('Maths', 'English', 'Tamil', 'Science', 'Social Science')),
  topic text not null,
  title text not null,
  due_on date not null,
  content jsonb not null
);

create table public.results (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  -- done: lesson or quiz finished. Homework goes submitted > checked or redo.
  status text not null check (status in ('done', 'submitted', 'checked', 'redo')),
  score int,
  total int,
  stars int check (stars between 1 and 3),
  feedback text,
  submitted_at timestamptz not null default now(),
  unique (task_id, student_id),
  check ((score is null and total is null) or (score >= 0 and total > 0 and score <= total))
);

create index on public.guardians (email);
create index on public.tasks (grade);
create index on public.results (student_id);

-- Helper functions -----------------------------------------------------
-- These run with the owner's rights so the rules can look things up that the
-- signed-in person can't read. They live outside the public API.

create function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teachers where user_id = auth.uid())
$$;

create function private.my_children() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select g.student_id
  from public.guardians g
  join auth.users u on lower(u.email) = g.email
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

create function private.my_grades() returns setof int
language sql stable security definer set search_path = '' as $$
  select grade from public.students where id in (select private.my_children())
$$;

-- Homework must arrive as 'submitted'; lessons and quizzes as 'done'.
create function private.can_hand_in(p_task uuid, p_student uuid, p_status text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tasks t
    join public.students s on s.grade = t.grade
    where t.id = p_task
      and s.id = p_student
      and s.id in (select private.my_children())
      and p_status = case when t.kind = 'homework' then 'submitted' else 'done' end
  )
$$;

-- Photos are stored as <student id>/<task id>.jpg
create function private.can_see_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher()
    or split_part(p_name, '/', 1) in (select c::text from private.my_children() c)
$$;

-- A photo can't be swapped after the teacher has checked it.
create function private.can_add_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_name, '/', 1) in (select c::text from private.my_children() c)
    and not exists (
      select 1 from public.results r
      where r.status = 'checked'
        and p_name = r.student_id::text || '/' || r.task_id::text || '.jpg'
    )
$$;

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- Access rules ---------------------------------------------------------

alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.guardians enable row level security;
alter table public.tasks enable row level security;
alter table public.results enable row level security;

revoke all on public.teachers, public.students, public.guardians, public.tasks, public.results
  from anon, authenticated;
grant select on public.teachers to authenticated;
grant select, insert, update, delete
  on public.students, public.guardians, public.tasks, public.results to authenticated;

create policy "see own teacher row" on public.teachers
  for select to authenticated using (user_id = (select auth.uid()));

create policy "teacher manages students" on public.students
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
create policy "parent sees own children" on public.students
  for select to authenticated using (id in (select private.my_children()));

create policy "teacher manages guardians" on public.guardians
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));

create policy "teacher manages tasks" on public.tasks
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
-- The second half keeps last year's work readable after a child moves up a grade.
create policy "parent sees children's tasks" on public.tasks
  for select to authenticated using (
    grade in (select private.my_grades())
    or exists (select 1 from public.results r where r.task_id = tasks.id)
  );

create policy "teacher manages results" on public.results
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
create policy "parent sees children's results" on public.results
  for select to authenticated using (student_id in (select private.my_children()));
create policy "parent hands in work" on public.results
  for insert to authenticated with check (
    stars is null and feedback is null
    and private.can_hand_in(task_id, student_id, status)
  );
create policy "parent hands in again until checked" on public.results
  for update to authenticated
  using (status <> 'checked' and student_id in (select private.my_children()))
  with check (
    stars is null and feedback is null
    and private.can_hand_in(task_id, student_id, status)
  );

-- Homework photos: private, JPEG only, 1 MB at most ---------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('homework', 'homework', false, 1048576, array['image/jpeg']);

create policy "see homework photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'homework' and private.can_see_photo(name));
create policy "add homework photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'homework' and private.can_add_photo(name));
create policy "replace homework photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'homework' and private.can_add_photo(name))
  with check (bucket_id = 'homework' and private.can_add_photo(name));
create policy "teacher deletes homework photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'homework' and (select private.is_teacher()));
