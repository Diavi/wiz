alter table public.settings add column if not exists pay_qr text not null default '';
create or replace function public.track(p_code text)
 returns jsonb language sql stable security definer set search_path to ''
as $function$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'estimate', o.estimate, 'deposit_paid', o.deposit_paid,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$function$;
