-- The buyer can't read the orders table directly, so the read rule asks a small checked helper instead.
create or replace function public.owns_order(p_order bigint)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.orders where id = p_order and user_id = (select auth.uid()) and user_id is not null);
$$;
revoke execute on function public.owns_order(bigint) from public, anon;
grant execute on function public.owns_order(bigint) to authenticated;

drop policy order_messages_read on public.order_messages;
create policy order_messages_read on public.order_messages for select to authenticated using (
  (select public.is_admin())
  or public.owns_order(order_id)
  or (seller_id is not null and exists (select 1 from public.seller_accounts a where a.owner = (select auth.uid()) and a.seller_id = order_messages.seller_id))
);

-- Messages sent in the same instant keep the order they were sent in (by id).
create or replace function public.order_thread(p_code text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare o public.orders; me uuid := (select auth.uid()); v_as text; v_sid uuid;
begin
  select * into o from public.orders where code = upper(trim(coalesce(p_code, '')));
  if not found then return null; end if;
  if me is not null and o.user_id = me then v_as := 'buyer';
  elsif (select public.is_admin()) then v_as := 'staff';
  else
    select a.seller_id into v_sid from public.seller_accounts a where a.owner = me;
    if v_sid is not null and o.items @> jsonb_build_array(jsonb_build_object('seller_id', v_sid::text)) then v_as := 'seller'; end if;
  end if;
  if v_as is null then
    return jsonb_build_object('as', null, 'has_owner', o.user_id is not null);
  end if;
  return jsonb_build_object('as', v_as, 'has_owner', o.user_id is not null,
    'shops', (select coalesce(jsonb_agg(distinct jsonb_build_object('id', s.id, 'name', s.name, 'house', s.is_house)), '[]')
              from jsonb_array_elements(o.items) it join public.sellers s on s.id::text = it->>'seller_id'
              where v_as <> 'seller' or s.id = v_sid),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'from', m.sender, 'shop', s.name, 'seller_id', m.seller_id, 'body', m.body, 'at', m.created_at) order by m.created_at, m.id), '[]')
             from public.order_messages m left join public.sellers s on s.id = m.seller_id
             where m.order_id = o.id and (v_as <> 'seller' or m.seller_id = v_sid)));
end $$;

create or replace function public.message_counts()
returns jsonb language sql stable security definer set search_path to '' as $$
  with me as (select (select public.is_admin()) adm,
                     (select a.seller_id from public.seller_accounts a where a.owner = (select auth.uid())) sid),
  m as (select o.code, mm.sender, mm.created_at, mm.id from public.order_messages mm join public.orders o on o.id = mm.order_id, me
        where me.adm or (me.sid is not null and mm.seller_id = me.sid))
  select coalesce(jsonb_object_agg(code, jsonb_build_object('n', n, 'wait', last_sender = 'buyer')), '{}')
  from (select code, count(*) n, (array_agg(sender order by created_at desc, id desc))[1] last_sender from m group by code) x;
$$;
