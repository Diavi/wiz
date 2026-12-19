-- 1) place_order: an order holding any item from abroad is marked with that market (Track then shows the flight steps).
do $$
declare d text; n text;
begin
  select pg_get_functiondef('public.place_order(jsonb)'::regprocedure) into d;
  n := replace(d, 'v_market := coalesce(v_market, p.market);',
                  'v_market := case when v_market is null or v_market = ''et'' then p.market else v_market end;');
  if n = d then raise exception 'place_order line not found'; end if;
  execute n;
end $$;

-- 2) my_orders also returns market, so the Account list uses the right step names.
drop function public.my_orders();
create function public.my_orders()
 returns table(code text, created_at timestamptz, step smallint, item_count integer, estimate integer, final_price integer, currency text, kind text, deposit_paid boolean, market text)
 language sql stable security definer set search_path to ''
as $$
  select o.code, o.created_at, o.step, o.item_count, o.estimate, o.final_price, o.currency, o.kind, o.deposit_paid, o.market
  from public.orders o where o.user_id = (select auth.uid()) order by o.created_at desc limit 50;
$$;
revoke all on function public.my_orders() from public, anon;
grant execute on function public.my_orders() to authenticated, service_role;
