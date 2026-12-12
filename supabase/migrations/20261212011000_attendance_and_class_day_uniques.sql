create unique index if not exists attendance_student_date_unique on public.attendance(student_id,date);
create unique index if not exists class_days_batch_date_unique on public.class_days(batch_id,date);
