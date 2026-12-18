-- WhatsApp numbers: run once in the Supabase SQL Editor, after teachers.sql.
-- Only owners can see or change them, the same as parent emails.

create table public.contacts (
  student_id uuid primary key references public.students (id) on delete cascade,
  -- Country code first, digits only, the way WhatsApp links need it: 919876543210
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{7,14}$')
);

alter table public.contacts enable row level security;
revoke all on public.contacts from anon, authenticated;
grant select, insert, update, delete on public.contacts to authenticated;

create policy "owner manages contacts" on public.contacts
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
