-- Results schema expansion (already applied to the linked Supabase project).
alter table public.tests add column if not exists topic text;
alter table public.tests add column if not exists name text;
alter table public.tests add column if not exists date date;
update public.tests set name=coalesce(name,title), date=coalesce(date,test_date) where name is null or date is null;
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
insert into public.test_marks(owner_id,test_id,student_id,marks,absent)
select owner_id,test_id,student_id,marks_obtained,false from public.test_results
on conflict(test_id,student_id) do nothing;

alter table public.message_queue add column if not exists test_id uuid references public.tests(id) on delete cascade;
alter table public.message_queue add column if not exists status text not null default 'queued';
alter table public.message_queue add column if not exists sent_at timestamptz;
create unique index if not exists message_queue_test_student_unique on public.message_queue(test_id,student_id) where test_id is not null;

create table if not exists public.report_card_tokens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(32),'hex'),
  created_at timestamptz not null default now()
);

alter table public.tests enable row level security;
alter table public.test_batches enable row level security;
alter table public.test_marks enable row level security;
alter table public.message_queue enable row level security;
alter table public.report_card_tokens enable row level security;

drop policy if exists "Owner manages tests" on public.tests;
create policy "Owner manages tests" on public.tests for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages test batches" on public.test_batches;
create policy "Owner manages test batches" on public.test_batches for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages test marks" on public.test_marks;
create policy "Owner manages test marks" on public.test_marks for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages message queue" on public.message_queue;
create policy "Owner manages message queue" on public.message_queue for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "Owner manages report tokens" on public.report_card_tokens;
create policy "Owner manages report tokens" on public.report_card_tokens for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));

create or replace function public.get_public_report_card(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'student_name',s.name,'enrolment_id',s.enrolment_id,'batch_name',b.name,
    'coaching_name',coalesce(st.coaching_name,'MV²'),
    'results',coalesce((
      select jsonb_agg(jsonb_build_object(
        'test_name',t.name,'test_date',t.date,'max_marks',t.max_marks,
        'marks',tm.marks,'absent',tm.absent,
        'percentage',case when tm.absent then null else round(tm.marks/nullif(t.max_marks,0)*100,1) end,
        'rank',(select 1+count(*) from public.test_marks x where x.test_id=t.id and not x.absent and x.marks>tm.marks)
      ) order by t.date desc)
      from public.test_marks tm join public.tests t on t.id=tm.test_id
      where tm.student_id=s.id and tm.owner_id=rt.owner_id
    ),'[]'::jsonb)
  )
  from public.report_card_tokens rt
  join public.students s on s.id=rt.student_id and s.owner_id=rt.owner_id
  left join public.batches b on b.id=s.batch_id
  left join public.settings st on st.owner_id=rt.owner_id
  where rt.token=p_token limit 1;
$$;
revoke all on function public.get_public_report_card(text) from public,anon,authenticated;
grant execute on function public.get_public_report_card(text) to service_role;
