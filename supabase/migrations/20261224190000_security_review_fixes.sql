-- Fixes from ChatGPT's review of PR #6 (issue #5). The first security file (20261224180000) is already on wiz-test,
-- so these changes come as a second file instead of editing the first.

-- 1. Staff's Hide: items hidden before 20261224180000 were never marked as hidden by staff.
--    Every seller item that is hidden right now is treated as hidden by staff, the safe choice: if a seller had
--    paused it themselves, staff can show it again on the desk. WIZ's own items have no seller account, so they
--    are left alone.
update public.products p set staff_hidden = true
 where not p.active and not p.staff_hidden
   and exists (select 1 from public.seller_accounts a where a.seller_id = p.seller_id);

-- 2. Staff's Hide, at the same moment: if staff hid an item in the same second the seller pressed Show, the
--    seller's Show could read "not hidden" and then win. Now the seller's step locks the item first ("for update"),
--    so it waits for staff's change to finish and then sees it.
create or replace function public.seller_set_active(p_id bigint, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_hidden boolean;
begin
  select p.staff_hidden into v_hidden
    from public.products p join public.seller_accounts a on a.seller_id = p.seller_id
   where a.owner = (select auth.uid()) and p.id = p_id
   for update of p;
  if not found then raise exception 'Item not found'; end if;
  if coalesce(p_active, false) and v_hidden then
    raise exception 'WIZ staff hid this item. Please message WIZ to show it again.';
  end if;
  update public.products set active = coalesce(p_active, false) where id = p_id;
end $$;

-- 3. The payment number: the website keeps the FIRST number a buyer sends for an order. Before this, anyone who
--    had the order code could replace it with another number. If a buyer typed it wrong, they message WIZ, and
--    staff check the right number in telebirr before pressing Mark paid.
create or replace function public.submit_pay_ref(p_code text, p_ref text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if char_length(trim(coalesce(p_ref, ''))) not between 4 and 40 then raise exception 'bad number'; end if;
  select * into o from public.orders where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found or o.deposit_paid or o.final_price is null then raise exception 'order not open for payment'; end if;
  if coalesce(o.pay_ref, '') <> '' then raise exception 'number already sent'; end if;
  update public.orders set pay_ref = trim(p_ref) where id = o.id;
end $$;

-- 4. Track shows only the last 4 characters of the payment number (the desk still shows all of it).
--    Everything else is the same as before.
create or replace function public.track(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'estimate', o.estimate, 'deposit_paid', o.deposit_paid,
    'pay_ref', case when coalesce(o.pay_ref, '') = '' then o.pay_ref else '••••' || right(o.pay_ref, 4) end,
    'step_times', o.step_times, 'updated_at', greatest(o.updated_at, (select max(p.created_at) from public.photos p where p.code = o.code)),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code),
    'review', (select jsonb_build_object('stars', r.stars, 'approved', r.approved) from public.reviews r where r.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$function$;

-- 5. place_order: (a) orders from the same phone number now wait in line (a lock just for that number), so two
--    orders sent at the same moment can't both slip under the limit of 5 an hour; (b) new order codes have 8
--    characters instead of 5 (about 850 billion possibilities instead of 28 million), drawn from a secure random
--    source, so guessing a code is practically impossible. Old 5-character codes keep working. Everything else is
--    the same as before.
-- The orders table only allowed 5-character codes, so it now allows 5 (old orders) or 8 (new ones).
alter table public.orders drop constraint orders_code_check;
alter table public.orders add constraint orders_code_check check (code ~ '^WIZ-([A-Z0-9]{5}|[A-Z0-9]{8})$');

create or replace function public.place_order(o jsonb)
returns text language plpgsql security definer set search_path = '' as $function$
declare
  v_kind text := coalesce(nullif(o->>'kind', ''), 'personal');
  v_phone text := left(trim(coalesce(o->>'phone', '')), 30);
  v_items jsonb := '[]'; v_total bigint := 0; v_n int := 0; v_market text;
  it jsonb; v_qty int; v_color text; v_fit text; p record; v_code text; v_rnd bytea; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_kind not in ('personal', 'wholesale') then raise exception 'Please try again'; end if;
  if jsonb_typeof(o->'items') is distinct from 'array' or jsonb_array_length(o->'items') not between 1 and 60 then raise exception 'Your bag is empty'; end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) < 9 then raise exception 'Please check the phone number'; end if;
  -- At most 5 orders from one phone number in the last hour (digits only, so "0911 22 33 44" = "0911223344").
  -- The lock makes a second order from the same number wait until the first one is saved, so both are counted.
  perform pg_advisory_xact_lock(hashtextextended('wiz.place_order:' || regexp_replace(v_phone, '\D', '', 'g'), 0));
  if (select count(*) from public.orders x
       where x.created_at > now() - interval '1 hour'
         and regexp_replace(x.phone, '\D', '', 'g') = regexp_replace(v_phone, '\D', '', 'g')) >= 5 then
    raise exception 'You placed several orders in the last hour. Please wait a little, or message WIZ.';
  end if;
  for it in select value from jsonb_array_elements(o->'items') loop
    if coalesce(it->>'pid', '') !~ '^[0-9]{1,18}$' then raise exception 'An item in your bag is no longer in the shop'; end if;
    select pr.id, pr.en, pr.birr, pr.market, pr.link, pr.size, pr.seller_id, pr.colors, pr.sizes, pr.soldout, pr.wholesale, pr.days, s.name as shop into p
      from public.products pr join public.sellers s on s.id = pr.seller_id
      where pr.id = (it->>'pid')::bigint and pr.active and pr.review = 'approved' and s.status = 'approved' and pr.birr > 0;
    if not found then raise exception 'An item in your bag is no longer in the shop'; end if;
    v_qty := case when it->>'qty' ~ '^[0-9]{1,4}$' then greatest(1, (it->>'qty')::int) else 1 end;
    v_color := left(trim(coalesce(it->>'color', '')), 30);
    v_fit := left(trim(coalesce(it->>'fit', '')), 30);
    if v_kind = 'personal' then
      if jsonb_array_length(p.colors) > 0 and not p.colors ? v_color then raise exception 'Please pick a colour for %', p.en; end if;
      if jsonb_array_length(p.sizes) > 0 and (not p.sizes ? v_fit or p.soldout ? v_fit) then raise exception 'Please pick a size for %', p.en; end if;
      if v_qty > 99 then v_qty := 99; end if;
    elsif not p.wholesale then raise exception '% is not sold wholesale', p.en;
    end if;
    v_items := v_items || jsonb_build_object('pid', p.id, 'seller_id', p.seller_id, 'shop', p.shop, 'name', p.en, 'link', p.link,
      'price', p.birr, 'qty', v_qty, 'size', p.size, 'color', v_color, 'fit', v_fit, 'days', p.days, 'from_shop', true,
      'note', concat_ws(' · ', 'Colour: ' || nullif(v_color, ''), 'Size: ' || nullif(v_fit, '')));
    v_total := v_total + p.birr::bigint * v_qty; v_n := v_n + v_qty; v_market := case when v_market is null or v_market = 'et' then p.market else v_market end;
  end loop;
  if v_n > 1000 then raise exception 'Too many pieces in one order'; end if;
  for i in 1..5 loop
    -- 8 characters from 31 letters and digits (no 0/O, 1/I/L, so a code read aloud can't be mixed up).
    -- The randomness comes from gen_random_uuid(), which uses the server's secure random source (random() is
    -- predictable). Two random bytes per character, skipping the uuid's fixed version bytes (6 and 8, 22 and 24).
    v_rnd := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
    v_code := 'WIZ-' || (select string_agg(substr(abc, 1 + ((get_byte(v_rnd, t.i) << 8) + get_byte(v_rnd, t.i + 1)) % 31, 1), '' order by t.n)
                         from unnest(array[0, 2, 4, 9, 11, 13, 16, 18]) with ordinality as t(i, n));
    begin
      insert into public.orders (code, market, kind, items, item_count, currency, estimate, name, phone, city, buyer_note, user_id)
      values (v_code, v_market, v_kind, v_items, v_n, 'ETB', v_total, left(trim(coalesce(o->>'name', '')), 100), v_phone,
        left(trim(coalesce(o->>'city', '')), 60), case when v_kind = 'wholesale' then left(trim(coalesce(o->>'buyer_note', '')), 500) else '' end,
        (select auth.uid()));
      return v_code;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'Please try again';
end $function$;
