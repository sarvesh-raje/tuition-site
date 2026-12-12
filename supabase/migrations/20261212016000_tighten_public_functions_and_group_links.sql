revoke all on function public.enforce_single_teacher_signup() from public,anon,authenticated;
revoke all on function public.register_first_teacher() from public,anon,authenticated;
alter table public.batches drop constraint if exists batches_whatsapp_group_url_check;
alter table public.batches add constraint batches_whatsapp_group_url_check check (whatsapp_group_url is null or whatsapp_group_url ~ '^https://chat\\.whatsapp\\.com/[A-Za-z0-9]+([/?#].*)?$');
