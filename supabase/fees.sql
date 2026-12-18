-- Fees: run once in the Supabase SQL Editor, after schema.sql.
-- The teacher manages everything here. A parent can only read their own children's rows.

-- What each student normally pays every month.
create table public.fee_rates (
  student_id uuid primary key references public.students (id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0)
);

-- What a student owes for one month. The amount is kept here so that changing
-- the normal fee later doesn't rewrite earlier months.
create table public.fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount numeric(10, 2) not null check (amount >= 0),
  due_on date not null,
  unique (student_id, month)
);

-- Money received. One month can be paid in several parts.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  fee_id uuid not null references public.fees (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  paid_on date not null,
  method text not null check (method in ('Cash', 'UPI', 'Bank transfer', 'Other'))
);
create index on public.payments (fee_id);

alter table public.fee_rates enable row level security;
alter table public.fees enable row level security;
alter table public.payments enable row level security;

revoke all on public.fee_rates, public.fees, public.payments from anon, authenticated;
grant select, insert, update, delete on public.fee_rates, public.fees, public.payments to authenticated;

create policy "teacher manages fee rates" on public.fee_rates
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));

create policy "teacher manages fees" on public.fees
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
create policy "parent sees children's fees" on public.fees
  for select to authenticated using (student_id in (select private.my_children()));

create policy "teacher manages payments" on public.payments
  for all to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
-- The rules on fees apply inside this lookup, so only their own children's fees match.
create policy "parent sees children's payments" on public.payments
  for select to authenticated using (fee_id in (select id from public.fees));
