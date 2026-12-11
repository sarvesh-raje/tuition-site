create table if not exists public.student_fee_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null,
  total_fee numeric(12,2) not null check (total_fee > 0),
  installment_count smallint not null check (installment_count between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_fee_plans_student_owner_fkey foreign key (student_id, owner_id) references public.students(id, owner_id) on delete cascade,
  constraint student_fee_plans_student_owner_unique unique (student_id, owner_id),
  constraint student_fee_plans_id_owner_unique unique (id, owner_id)
);

create table if not exists public.fee_installments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  fee_plan_id uuid not null,
  installment_number smallint not null check (installment_number between 1 and 12),
  amount numeric(12,2) not null check (amount > 0),
  due_date date not null,
  created_at timestamptz not null default now(),
  constraint fee_installments_plan_owner_fkey foreign key (fee_plan_id, owner_id) references public.student_fee_plans(id, owner_id) on delete cascade,
  constraint fee_installments_id_owner_unique unique (id, owner_id),
  constraint fee_installments_plan_number_unique unique (fee_plan_id, installment_number)
);

alter table public.payments add column if not exists installment_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='payments_installment_owner_fkey' and conrelid='public.payments'::regclass) then
    alter table public.payments add constraint payments_installment_owner_fkey
      foreign key (installment_id, owner_id) references public.fee_installments(id, owner_id);
  end if;
end $$;

create index if not exists student_fee_plans_owner_student_idx on public.student_fee_plans(owner_id, student_id);
create index if not exists fee_installments_owner_due_idx on public.fee_installments(owner_id, due_date);
create index if not exists payments_installment_owner_idx on public.payments(owner_id, installment_id);

alter table public.student_fee_plans enable row level security;
alter table public.fee_installments enable row level security;

drop policy if exists "teacher owns student fee plans" on public.student_fee_plans;
create policy "teacher owns student fee plans" on public.student_fee_plans for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "teacher owns fee installments" on public.fee_installments;
create policy "teacher owns fee installments" on public.fee_installments for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- New public-schema tables are explicitly exposed only to authenticated teachers.
grant select, insert, update, delete on public.student_fee_plans to authenticated;
grant select, insert, update, delete on public.fee_installments to authenticated;
