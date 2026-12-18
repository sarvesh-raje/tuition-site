alter table public.group_messages
  drop constraint if exists group_messages_type_check;

update public.group_messages
set type = 'custom'
where type <> 'custom';

alter table public.group_messages
  add constraint group_messages_type_check
  check (type = 'custom');
