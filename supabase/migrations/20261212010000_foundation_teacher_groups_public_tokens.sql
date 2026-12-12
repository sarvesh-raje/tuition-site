-- MV² foundation: teacher-only access, batch group messaging, and token-only public lookups.
alter table public.batches add column if not exists whatsapp_group_url text;
alter table public.students add column if not exists report_token text;
alter table public.students alter column report_token set default encode(extensions.gen_random_bytes(32), 'hex');
update public.students set report_token=encode(extensions.gen_random_bytes(32), 'hex') where report_token is null;
alter table public.students alter column report_token set not null;
create unique index if not exists students_report_token_unique on public.students(report_token);
alter table public.settings alter column coaching_name drop default;
alter table public.settings alter column tagline drop default;

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('absent','cancelled','result','announcement')),
  text text not null,
  created_at timestamptz not null default now(),
  current_target_index integer not null default 0,
  completed_at timestamptz
);
create table if not exists public.group_message_targets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  group_message_id uuid not null references public.group_messages(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sent','skipped')),
  sent_at timestamptz,
  unique(group_message_id,batch_id)
);
create index if not exists group_message_targets_message_idx on public.group_message_targets(group_message_id);
create index if not exists group_messages_owner_created_idx on public.group_messages(owner_id,created_at desc);
alter table public.group_messages enable row level security;
alter table public.group_message_targets enable row level security;
drop policy if exists "teacher owns group messages" on public.group_messages;
create policy "teacher owns group messages" on public.group_messages for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
drop policy if exists "teacher owns group message targets" on public.group_message_targets;
create policy "teacher owns group message targets" on public.group_message_targets for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
drop policy if exists "public reads active batches" on public.batches;
drop policy if exists "public reads coaching settings" on public.settings;
revoke all on all tables in schema public from anon;
grant select,insert,update,delete on public.settings,public.batches,public.students,public.class_days,public.attendance,public.tests,public.test_batches,public.test_marks,public.payments,public.group_messages,public.group_message_targets,public.teacher_accounts to authenticated;

create or replace function public.enforce_single_teacher_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(748392, 1);
  if exists (select 1 from public.teacher_accounts) then
    raise exception 'Teacher account already exists. Public sign-up is disabled.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create or replace function public.register_first_teacher()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.teacher_accounts(user_id) values (new.id);
  return new;
end;
$$;
drop trigger if exists enforce_single_teacher_signup on auth.users;
create trigger enforce_single_teacher_signup before insert on auth.users for each row execute function public.enforce_single_teacher_signup();
drop trigger if exists register_first_teacher on auth.users;
create trigger register_first_teacher after insert on auth.users for each row execute function public.register_first_teacher();

create or replace function public.get_receipt(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'receipt_number', upper(substr(replace(p.receipt_token::text,'-',''),1,10)),
    'student_name', s.name, 'enrolment_id', s.enrolment_id, 'batch_name', b.name,
    'class_level', b.class_level, 'amount', p.amount, 'label', p.label, 'method', p.method,
    'note', p.note, 'confirmed_at', p.confirmed_at, 'coaching_name', st.coaching_name, 'address', st.address
  )
  from public.payments p join public.students s on s.id=p.student_id and s.owner_id=p.owner_id
  left join public.batches b on b.id=s.batch_id left join public.settings st on st.owner_id=p.owner_id
  where p.receipt_token=p_token limit 1;
$$;
create or replace function public.get_report_card(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'student_name', s.name, 'enrolment_id', s.enrolment_id, 'batch_name', b.name,
    'class_level', b.class_level, 'coaching_name', st.coaching_name, 'tagline', st.tagline,
    'results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'test_name', t.name, 'test_date', coalesce(t.date,t.test_date), 'max_marks', t.max_marks,
        'marks', tm.marks, 'absent', tm.absent,
        'percentage', case when tm.absent then null else round(tm.marks/nullif(t.max_marks,0)*100,1) end,
        'batch_rank', (select 1+count(*) from public.test_marks other join public.students os on os.id=other.student_id where other.test_id=t.id and os.batch_id=s.batch_id and not other.absent and not tm.absent and other.marks>tm.marks)
      ) order by coalesce(t.date,t.test_date) desc)
      from public.test_marks tm join public.tests t on t.id=tm.test_id
      where tm.student_id=s.id and tm.owner_id=s.owner_id
    ), '[]'::jsonb), 'address', st.address
  )
  from public.students s left join public.batches b on b.id=s.batch_id left join public.settings st on st.owner_id=s.owner_id
  where s.report_token=p_token limit 1;
$$;
revoke all on function public.get_receipt(uuid) from public,anon,authenticated;
revoke all on function public.get_report_card(text) from public,anon,authenticated;
grant execute on function public.get_receipt(uuid) to anon,authenticated;
grant execute on function public.get_report_card(text) to anon,authenticated;
