alter table public.students drop constraint if exists students_batch_id_owner_id_fkey;
alter table public.students add constraint students_batch_id_owner_id_fkey foreign key (batch_id,owner_id) references public.batches(id,owner_id) on delete cascade;
alter table public.tests drop constraint if exists tests_batch_id_fkey;
alter table public.tests add constraint tests_batch_id_fkey foreign key (batch_id) references public.batches(id) on delete set null;
