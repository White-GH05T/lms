-- Arabic as a subject: run in the Supabase SQL Editor, after child_details.sql.
-- It only adds Arabic to the subjects work can be set for. No student, work or fee is changed.

begin;

alter table public.tasks drop constraint tasks_subject_check;
alter table public.tasks add constraint tasks_subject_check
  check (subject in ('Maths', 'English', 'Tamil', 'Arabic', 'Science', 'Social Science'));

commit;

-- Check the result: the rule shown should include Arabic.
select pg_get_constraintdef(oid) as subjects from pg_constraint where conname = 'tasks_subject_check';
