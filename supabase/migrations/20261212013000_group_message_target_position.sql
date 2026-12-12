alter table public.group_message_targets add column if not exists position integer not null default 0;
