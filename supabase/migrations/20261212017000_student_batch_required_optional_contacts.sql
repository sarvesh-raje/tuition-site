alter table public.students alter column batch_id set not null;
alter table public.students alter column student_phone drop not null;
alter table public.students alter column parent_name drop not null;
alter table public.students alter column parent_phone drop not null;
