alter table public.students alter column parent_name set not null;
alter table public.students add constraint students_parent_name_nonempty check (btrim(parent_name) <> '');
