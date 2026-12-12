-- Multi-batch test results schema.
alter table public.tests add column if not exists topic text;
alter table public.tests add column if not exists name text;
alter table public.tests add column if not exists date date;
update public.tests set name=coalesce(name,title),date=coalesce(date,test_date) where name is null or date is null;
alter table public.tests alter column name set not null;
alter table public.tests alter column date set not null;
alter table public.tests alter column batch_id drop not null;

create table if not exists public.test_batches (
  test_id uuid not null references public.tests(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  primary key(test_id,batch_id)
);
insert into public.test_batches(test_id,batch_id,owner_id)
select id,batch_id,owner_id from public.tests where batch_id is not null on conflict do nothing;

create table if not exists public.test_marks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  test_id uuid not null references public.tests(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  marks numeric,
  absent boolean not null default false,
  created_at timestamptz not null default now(),
  unique(test_id,student_id),
  check((absent and marks is null) or (not absent and marks is not null and marks >= 0))
);

do $$
begin
  if to_regclass('public.test_results') is not null then
    insert into public.test_marks(owner_id,test_id,student_id,marks,absent)
    select owner_id,test_id,student_id,marks_obtained,false from public.test_results
    on conflict(test_id,student_id) do nothing;
  end if;
end;
$$;

alter table public.tests enable row level security;
alter table public.test_batches enable row level security;
alter table public.test_marks enable row level security;
drop policy if exists "Owner manages tests" on public.tests;
create policy "Owner manages tests" on public.tests for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages test batches" on public.test_batches;
create policy "Owner manages test batches" on public.test_batches for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages test marks" on public.test_marks;
create policy "Owner manages test marks" on public.test_marks for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
