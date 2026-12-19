alter table public.orders add column if not exists pay_ref text not null default '' check (char_length(pay_ref) <= 40);

create or replace function public.submit_pay_ref(p_code text, p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_ref,''))) not between 4 and 40 then raise exception 'bad number'; end if;
  update public.orders set pay_ref = trim(p_ref)
   where code = upper(trim(p_code)) and deposit_paid = false and final_price is not null;
  if not found then raise exception 'order not open for payment'; end if;
end $$;
revoke all on function public.submit_pay_ref(text, text) from public;
grant execute on function public.submit_pay_ref(text, text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.track(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'estimate', o.estimate, 'deposit_paid', o.deposit_paid, 'pay_ref', o.pay_ref,
    'step_times', o.step_times, 'updated_at', greatest(o.updated_at, (select max(p.created_at) from public.photos p where p.code = o.code)),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$function$;
