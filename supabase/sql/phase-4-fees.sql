alter table public.payments
  alter column receipt_token set default gen_random_uuid(),
  alter column confirmed_at set default now();

create index if not exists payments_owner_month_idx
  on public.payments (owner_id, month);

create index if not exists payments_student_month_idx
  on public.payments (student_id, month);

comment on column public.payments.receipt_token is
  'Random UUID bearer token used only to retrieve one public receipt through the public-receipt Edge Function.';
