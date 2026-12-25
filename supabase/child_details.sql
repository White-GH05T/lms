-- Short registration and child details: run once in the Supabase SQL Editor, after registration.sql.
-- Run it BEFORE uploading the new version of the site.
--
-- Parents no longer choose a secret number or a grade when they register. After approval they
-- can fill in the grade, school, tuition time and online classes, or skip all of it.

begin;

alter table public.students
  -- No longer used. Old numbers are kept, in case you want them back.
  alter column pin drop not null,
  alter column grade drop not null,
  add column school text check (length(school) between 1 and 80),
  add column class_time text check (length(class_time) between 1 and 60),
  -- Whether the parent accepts online classes on Google Meet. Empty means not answered.
  add column online boolean,
  -- True for children who are already here, so their parents are not stopped by the form.
  add column details_asked boolean not null default true;
alter table public.students alter column details_asked set default false;

-- Parents can't change students directly. This changes only these details, for their own child.
create function public.save_child_details(p_student uuid, p_grade int, p_school text, p_time text, p_online boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.my_children() c where c = p_student) then
    raise exception 'Only a parent of this child can change these details' using errcode = '42501';
  end if;
  update public.students set
    grade = p_grade, school = nullif(btrim(p_school), ''), class_time = nullif(btrim(p_time), ''),
    online = p_online, details_asked = true
  where id = p_student;
end $$;
revoke all on function public.save_child_details(uuid, int, text, text, boolean) from public, anon;
grant execute on function public.save_child_details(uuid, int, text, text, boolean) to authenticated;

commit;

-- Check the result: this should show your students, all with details_asked = true.
select first_name, grade, school, class_time, online, details_asked from public.students order by first_name;
