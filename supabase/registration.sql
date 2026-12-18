-- Registration: run once in the Supabase SQL Editor, after teachers.sql, contacts.sql and meet_links.sql.
-- Run it BEFORE turning on sign-ups in Supabase.
--
-- Anyone can register, but a new account sees nothing until an owner approves it and
-- chooses its children. Sign-ins that exist already stay approved.

begin;

-- Tables ---------------------------------------------------------------

-- One row for every sign-in. What people typed when they registered is not checked by
-- anyone, so it gives no access. Only status, teachers and guardians do.
create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Copied once. Someone who changes their sign-in email later doesn't get another family's children.
  email text not null check (email = lower(email)),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'stopped')),
  wants text not null default 'family' check (wants in ('family', 'teacher')),
  name text not null default '' check (length(name) <= 60),
  child_name text check (length(child_name) between 1 and 40),
  grade int check (grade between 1 and 12),
  pin text check (pin ~ '^[0-9]{4}$'),
  whatsapp text check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now()
);
create index on public.accounts (email);

insert into public.accounts (user_id, email, status, wants, name, created_at)
select u.id, lower(coalesce(u.email, '')),
  case when u.email_confirmed_at is null and t.user_id is null then 'waiting' else 'approved' end,
  case when t.user_id is null then 'family' else 'teacher' end,
  coalesce(t.name, ''), u.created_at
from auth.users u left join public.teachers t on t.user_id = u.id;

-- Every new sign-in starts as waiting, whatever it asks for. Details that don't fit are left out.
create function private.new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  typed jsonb := coalesce(new.raw_user_meta_data, '{}');
begin
  insert into public.accounts (user_id, email, wants, name, child_name, grade, pin, whatsapp)
  values (
    new.id, lower(coalesce(new.email, '')),
    case when typed ->> 'wants' = 'teacher' then 'teacher' else 'family' end,
    coalesce(left(btrim(typed ->> 'name'), 60), ''),
    nullif(left(btrim(typed ->> 'child_name'), 40), ''),
    case when typed ->> 'grade' ~ '^([1-9]|1[0-2])$' then (typed ->> 'grade')::int end,
    case when typed ->> 'pin' ~ '^[0-9]{4}$' then typed ->> 'pin' end,
    case when typed ->> 'whatsapp' ~ '^[1-9][0-9]{7,14}$' then typed ->> 'whatsapp' end
  );
  return new;
end $$;
create trigger new_account after insert on auth.users
  for each row execute function private.new_account();

-- Access rules ---------------------------------------------------------

-- Every rule for parents goes through here, so this one change locks out accounts that are not approved.
create or replace function private.my_children() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select g.student_id
  from public.guardians g
  join public.accounts a on a.email = g.email
  where a.user_id = auth.uid() and a.status = 'approved'
$$;

alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;
-- Read only. Changes go through the functions below.
grant select on public.accounts to authenticated;
create policy "see own account" on public.accounts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "owner sees accounts" on public.accounts
  for select to authenticated using ((select private.is_owner()));

-- What owners can do ---------------------------------------------------

-- Approves an account, or changes which children an approved one sees.
-- p_new is a student to add: first_name, grade, avatar and pin.
create function public.approve_account(p_user uuid, p_teacher boolean, p_students uuid[], p_new jsonb, p_classes uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  account public.accounts;
  children uuid[] := coalesce(p_students, '{}');
  added uuid;
begin
  if not private.is_owner() then
    raise exception 'Only an owner can approve accounts' using errcode = '42501';
  end if;
  select * into account from public.accounts where user_id = p_user for update;
  if not found then raise exception 'This account no longer exists'; end if;

  if p_teacher then
    insert into public.teachers (user_id, name)
    values (p_user, coalesce(nullif(account.name, ''), 'Teacher')) on conflict (user_id) do nothing;
  else
    if p_new is not null then
      -- Stops two owners who approve at the same time from adding the child twice.
      if account.status = 'approved' then raise exception 'This account is already approved'; end if;
      insert into public.students (first_name, grade, avatar, pin)
      values (p_new ->> 'first_name', (p_new ->> 'grade')::int, p_new ->> 'avatar', p_new ->> 'pin')
      returning id into added;
      insert into public.class_students (class_id, student_id)
      select c, added from unnest(coalesce(p_classes, '{}')) c;
      children := children || added;
    end if;
    if cardinality(children) = 0 then raise exception 'Choose at least one child'; end if;
    delete from public.guardians where email = account.email and student_id <> all (children);
    insert into public.guardians (student_id, email)
    select c, account.email from unnest(children) c on conflict do nothing;
    if account.status <> 'approved' and account.whatsapp is not null then
      insert into public.contacts (student_id, whatsapp)
      select c, account.whatsapp from unnest(children) c on conflict do nothing;
    end if;
  end if;
  update public.accounts set status = 'approved', pin = null where user_id = p_user;
end $$;

-- Locks an approved parent out. Their children and work are kept.
create function public.stop_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Only an owner can stop accounts' using errcode = '42501';
  end if;
  if exists (select 1 from public.teachers where user_id = p_user) then
    raise exception 'Remove this teacher first';
  end if;
  update public.accounts set status = 'stopped' where user_id = p_user;
end $$;

-- Deletes the sign-in and what was typed when registering. Students and their work are kept.
create function public.delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Only an owner can delete accounts' using errcode = '42501';
  end if;
  if exists (select 1 from public.teachers where user_id = p_user)
    or exists (select 1 from public.accounts where user_id = p_user and status = 'approved') then
    raise exception 'Stop this account first';
  end if;
  delete from auth.users where id = p_user;
end $$;

-- Teachers register and are approved now.
drop function public.add_teacher(text, text);

revoke all on function private.new_account() from public, anon, authenticated;
revoke all on function public.approve_account(uuid, boolean, uuid[], jsonb, uuid[]), public.stop_account(uuid), public.delete_account(uuid)
  from public, anon;
grant execute on function public.approve_account(uuid, boolean, uuid[], jsonb, uuid[]), public.stop_account(uuid), public.delete_account(uuid)
  to authenticated;

commit;

-- Check the result: everyone who could sign in before should be approved.
select status, wants, count(*) from public.accounts group by status, wants order by 1, 2;
