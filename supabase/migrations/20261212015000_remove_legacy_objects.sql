-- Retire legacy per-student messaging and duplicate result columns.
insert into public.test_marks(owner_id,test_id,student_id,marks,absent)
select tr.owner_id,tr.test_id,tr.student_id,tr.marks_obtained,false
from public.test_results tr
on conflict(test_id,student_id) do nothing;

drop trigger if exists sync_test_legacy_columns on public.tests;
drop function if exists public.sync_test_legacy_columns();

create or replace function public.get_report_card(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'student_name',s.name,'enrolment_id',s.enrolment_id,'batch_name',b.name,
    'class_level',b.class_level,'coaching_name',st.coaching_name,'tagline',st.tagline,
    'results',coalesce((
      select jsonb_agg(jsonb_build_object(
        'test_name',t.name,'test_date',t.date,'max_marks',t.max_marks,
        'marks',tm.marks,'absent',tm.absent,
        'percentage',case when tm.absent then null else round(tm.marks/nullif(t.max_marks,0)*100,1) end,
        'batch_rank',(select 1+count(*) from public.test_marks other join public.students os on os.id=other.student_id where other.test_id=t.id and os.batch_id=s.batch_id and not other.absent and not tm.absent and other.marks>tm.marks),
        'overall_rank',(select 1+count(*) from public.test_marks other where other.test_id=t.id and not other.absent and not tm.absent and other.marks>tm.marks)
      ) order by t.date desc)
      from public.test_marks tm join public.tests t on t.id=tm.test_id
      where tm.student_id=s.id and tm.owner_id=s.owner_id
    ),'[]'::jsonb),'address',st.address
  )
  from public.students s left join public.batches b on b.id=s.batch_id left join public.settings st on st.owner_id=s.owner_id
  where s.report_token=p_token limit 1;
$$;
revoke all on function public.get_report_card(text) from public,anon,authenticated;
grant execute on function public.get_report_card(text) to anon,authenticated;

drop function if exists public.get_public_receipt(uuid);
drop function if exists public.get_public_report_card(text);
drop table if exists public.message_queue cascade;
drop table if exists public.report_card_tokens cascade;
drop table if exists public.test_results cascade;

alter table public.settings drop column if exists teacher_name;
alter table public.students drop column if exists is_active;
alter table public.payments drop column if exists created_at;
alter table public.tests drop column if exists title;
alter table public.tests drop column if exists test_date;
alter table public.tests drop column if exists batch_id;

drop index if exists public.students_owner_active_idx;
drop index if exists public.attendance_student_date_unique;
drop index if exists public.class_days_batch_date_unique;
comment on column public.payments.receipt_token is 'Random unguessable token used only by get_receipt(token).';
