create or replace function public.get_public_site_content()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'settings', (
      select jsonb_build_object(
        'coaching_name', s.coaching_name,
        'tagline', s.tagline,
        'teacher_phone', s.teacher_phone,
        'address', s.address
      )
      from public.settings s
      order by s.created_at asc
      limit 1
    ),
    'batches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'class_level', b.class_level,
        'name', b.name,
        'days', b.days,
        'start_time', b.start_time,
        'end_time', b.end_time
      ) order by b.class_level, b.start_time)
      from public.batches b
      where b.status = 'active'
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_public_site_content() from public;
grant execute on function public.get_public_site_content() to anon, authenticated;
