-- Separate classes for separate teachers.
-- Run once in the Supabase SQL Editor, after schema.sql and fees.sql.
--
-- Who can do what from now on:
--   Owner    everything: teachers, classes, students, fees and all work.
--            There can be more than one.
--   Teacher  sees the students in their own classes, and sets, checks and
--            deletes work for those classes. Nothing from other teachers, no fees and no
--            parent emails.
--   Parent   as before, for their own children only
--
-- Work that is already in the database is kept. Each grade becomes a class that
-- belongs to the owner. The owner is the teacher whose sign-in was made first.

begin;

do $$ begin
  if to_regclass('public.fees') is null then
    raise exception 'Run fees.sql first, then run this file again.';
  end if;
end $$;

-- Tables ---------------------------------------------------------------

alter table public.teachers
  add column name text not null default 'Teacher' check (length(name) between 1 and 60),
  add column is_owner boolean not null default false;
update public.teachers set is_owner = true where user_id = (
  select t.user_id from public.teachers t join auth.users u on u.id = t.user_id
  order by u.created_at limit 1
);

-- A class has one teacher. A teacher can't be removed while they still have one.
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  teacher_id uuid not null references public.teachers (user_id)
);
create index on public.classes (teacher_id);

-- A student can be in several classes, with different teachers.
create table public.class_students (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  primary key (class_id, student_id)
);
create index on public.class_students (student_id);

-- Work is set for a class instead of a grade.
alter table public.tasks add column class_id uuid references public.classes (id);

insert into public.classes (name, teacher_id)
select 'Grade ' || g.grade, t.user_id
from (select grade from public.students union select grade from public.tasks) g
join public.teachers t on t.is_owner;
insert into public.class_students (class_id, student_id)
select c.id, s.id from public.students s join public.classes c on c.name = 'Grade ' || s.grade;
update public.tasks t set class_id = c.id from public.classes c where c.name = 'Grade ' || t.grade;

alter table public.tasks alter column class_id set not null;
alter table public.tasks alter column grade drop not null; -- no longer used
create index on public.tasks (class_id);

-- Helper functions -----------------------------------------------------

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teachers where user_id = auth.uid() and is_owner)
$$;

create function private.my_classes() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.classes where teacher_id = auth.uid()
$$;

create function private.my_students() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select student_id from public.class_students where class_id in (select private.my_classes())
$$;

create function private.my_class_tasks() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.tasks where class_id in (select private.my_classes())
$$;

create function private.my_childrens_classes() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.class_students where student_id in (select private.my_children())
$$;

create or replace function private.can_hand_in(p_task uuid, p_student uuid, p_status text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tasks t
    join public.class_students cs on cs.class_id = t.class_id
    where t.id = p_task
      and cs.student_id = p_student
      and cs.student_id in (select private.my_children())
      and p_status = case when t.kind = 'homework' then 'submitted' else 'done' end
  )
$$;

-- A teacher sees a photo only if it was handed in for one of their own tasks.
create or replace function private.can_see_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner()
    or split_part(p_name, '/', 1) in (select c::text from private.my_children() c)
    or split_part(p_name, '/', 2) in (select t::text || '.jpg' from private.my_class_tasks() t)
$$;

-- Access rules ---------------------------------------------------------

drop policy "see own teacher row" on public.teachers;
drop policy "teacher manages students" on public.students;
drop policy "teacher manages guardians" on public.guardians;
drop policy "teacher manages tasks" on public.tasks;
drop policy "parent sees children's tasks" on public.tasks;
drop policy "teacher manages results" on public.results;
drop policy "teacher manages fee rates" on public.fee_rates;
drop policy "teacher manages fees" on public.fees;
drop policy "teacher manages payments" on public.payments;
drop policy "teacher deletes homework photos" on storage.objects;
drop function private.is_teacher();
drop function private.my_grades();

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

alter table public.classes enable row level security;
alter table public.class_students enable row level security;
revoke all on public.classes, public.class_students from anon, authenticated;
grant select, insert, update, delete on public.classes, public.class_students to authenticated;

-- Teachers are added with add_teacher() below, so there is no insert or update here.
grant delete on public.teachers to authenticated;
create policy "see own teacher row" on public.teachers
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_owner()));
create policy "owner removes other teachers" on public.teachers
  for delete to authenticated using ((select private.is_owner()) and not is_owner);

create policy "owner manages classes" on public.classes
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher sees own classes" on public.classes
  for select to authenticated using (teacher_id = (select auth.uid()));
create policy "parent sees children's classes" on public.classes
  for select to authenticated using (id in (select private.my_childrens_classes()));

create policy "owner manages class lists" on public.class_students
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher sees own class lists" on public.class_students
  for select to authenticated using (class_id in (select private.my_classes()));
create policy "parent sees own children's places" on public.class_students
  for select to authenticated using (student_id in (select private.my_children()));

create policy "owner manages students" on public.students
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher sees own students" on public.students
  for select to authenticated using (id in (select private.my_students()));

create policy "owner manages guardians" on public.guardians
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "owner manages tasks" on public.tasks
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher manages own class tasks" on public.tasks
  for all to authenticated
  using (class_id in (select private.my_classes()))
  with check (class_id in (select private.my_classes()));
-- The second half keeps old work readable after a child leaves a class.
create policy "parent sees children's tasks" on public.tasks
  for select to authenticated using (
    class_id in (select private.my_childrens_classes())
    or exists (
      select 1 from public.results r
      where r.task_id = tasks.id and r.student_id in (select private.my_children())
    )
  );

create policy "owner manages results" on public.results
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher sees own class results" on public.results
  for select to authenticated using (task_id in (select private.my_class_tasks()));
create policy "teacher marks own class results" on public.results
  for update to authenticated
  using (task_id in (select private.my_class_tasks()))
  with check (task_id in (select private.my_class_tasks()));

create policy "owner manages fee rates" on public.fee_rates
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner manages fees" on public.fees
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner manages payments" on public.payments
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- A teacher who deletes one of their own tasks also deletes the photos handed in for it.
create policy "owner or own teacher deletes homework photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'homework' and (
    (select private.is_owner())
    or split_part(name, '/', 2) in (select t::text || '.jpg' from private.my_class_tasks() t)
  ));

-- Lets the owner turn an existing sign-in into a teacher. It returns false when
-- no confirmed sign-in uses that email.
create function public.add_teacher(p_name text, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
begin
  if not private.is_owner() then
    raise exception 'Only the owner can add teachers' using errcode = '42501';
  end if;
  select id into found_id from auth.users
  where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if found_id is null then return false; end if;
  insert into public.teachers (user_id, name) values (found_id, trim(p_name))
  on conflict (user_id) do update set name = excluded.name;
  return true;
end $$;
revoke all on function public.add_teacher(text, text) from public, anon;
grant execute on function public.add_teacher(text, text) to authenticated;

commit;

-- Check the result: your row should say is_owner = true. To make someone else an owner too:
--   update public.teachers set is_owner = true
--   where user_id = (select id from auth.users where email = 'their@email.com');
select u.email, t.name, t.is_owner
from public.teachers t join auth.users u on u.id = t.user_id;
