-- Google Meet links for online classes: run once in the Supabase SQL Editor, after teachers.sql.

create table public.meet_links (
  class_id uuid primary key references public.classes (id) on delete cascade,
  -- Only Google Meet addresses, so children are never sent to another site.
  url text not null check (url ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$')
);

alter table public.meet_links enable row level security;
revoke all on public.meet_links from anon, authenticated;
grant select, insert, update, delete on public.meet_links to authenticated;

create policy "owner manages meet links" on public.meet_links
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "teacher manages own class meet links" on public.meet_links
  for all to authenticated
  using (class_id in (select private.my_classes()))
  with check (class_id in (select private.my_classes()));
create policy "parent sees children's meet links" on public.meet_links
  for select to authenticated using (class_id in (select private.my_childrens_classes()));
