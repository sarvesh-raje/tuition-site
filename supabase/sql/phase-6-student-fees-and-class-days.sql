alter table public.students add column if not exists monthly_fee numeric(10,2) check (monthly_fee is null or monthly_fee >= 0);
update public.students s set monthly_fee = b.monthly_fee from public.batches b where s.batch_id = b.id and s.monthly_fee is null and b.monthly_fee is not null and b.monthly_fee > 0;
alter table public.batches drop column if exists monthly_fee;
create table if not exists public.class_days (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  date date not null,
  status text not null check (status in ('held','cancelled')),
  note text,
  created_at timestamptz not null default now(),
  unique (batch_id, date)
);
alter table public.class_days enable row level security;
drop policy if exists "teacher owns class days" on public.class_days;
create policy "teacher owns class days" on public.class_days for all to authenticated
using (owner_id = (select auth.uid()) and exists (select 1 from public.batches b where b.id = class_days.batch_id and b.owner_id = (select auth.uid())))
with check (owner_id = (select auth.uid()) and exists (select 1 from public.batches b where b.id = class_days.batch_id and b.owner_id = (select auth.uid())));
grant select, insert, update, delete on public.class_days to authenticated;
grant select, update, insert on public.students to authenticated;
