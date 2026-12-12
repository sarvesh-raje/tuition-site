alter table public.students drop constraint if exists students_parent_name_nonempty;
alter table public.students alter column parent_name drop not null;
