-- Security hardening before launch (issue #5).
-- Supabase's security check lists 31 functions that visitors or signed-in users can call. All 31 are meant to be
-- called and each one checks who is asking (see docs/security.md). While checking them, three real gaps turned up.
-- This file closes them.

-- 1. New functions start closed.
--    Supabase's default gives EXECUTE on every NEW function in the public schema to visitors (anon) and to every
--    signed-in user (authenticated). So a helper added later would be open to the internet unless its migration
--    remembered to take that away. From now on a new function is closed, and a migration opens it on purpose with
--    "grant execute ... to anon, authenticated". Functions that already exist keep the rights they have now.
--    Two lines, because Postgres itself also gives every new function to "public" (everyone) in every schema,
--    and Supabase adds anon and authenticated for the public schema on top.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;

-- 2. Staff's Hide sticks.
--    The desk hides an item by setting active = false, and seller_set_active let the seller turn it back on, so a
--    seller could re-show an item that staff took down. Now the database remembers that staff hid it.
alter table public.products add column if not exists staff_hidden boolean not null default false;
comment on column public.products.staff_hidden is 'True when staff hid the item on the desk. Only staff can show it again.';

-- Runs by itself whenever an item's "active" changes: if staff made the change, remember it.
-- (A seller's own Hide/Show goes through seller_set_active, where is_admin() is false, so it changes nothing here.)
create or replace function public.products_staff_hidden()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.active is distinct from old.active and (select public.is_admin()) then
    new.staff_hidden := not new.active;
  end if;
  return new;
end $$;
revoke execute on function public.products_staff_hidden() from public, anon, authenticated;

drop trigger if exists products_staff_hidden on public.products;
create trigger products_staff_hidden before update of active on public.products
  for each row execute function public.products_staff_hidden();

-- The seller's own Hide/Show: same as before, but it can't show an item that staff hid.
create or replace function public.seller_set_active(p_id bigint, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_hidden boolean;
begin
  select p.staff_hidden into v_hidden
    from public.products p join public.seller_accounts a on a.seller_id = p.seller_id
   where a.owner = (select auth.uid()) and p.id = p_id;
  if not found then raise exception 'Item not found'; end if;
  if coalesce(p_active, false) and v_hidden then
    raise exception 'WIZ staff hid this item. Please message WIZ to show it again.';
  end if;
  update public.products set active = coalesce(p_active, false) where id = p_id;
end $$;

-- 3. A limit on placing orders.
--    Anyone can place an order without signing in (that is how the shop works), so nothing stopped a script from
--    filling the desk with fake orders. Now one phone number can place at most 5 orders in an hour. A real buyer
--    places one order per checkout, so this never gets in their way. Everything else is the same as before.
create or replace function public.place_order(o jsonb)
returns text language plpgsql security definer set search_path = '' as $function$
declare
  v_kind text := coalesce(nullif(o->>'kind', ''), 'personal');
  v_phone text := left(trim(coalesce(o->>'phone', '')), 30);
  v_items jsonb := '[]'; v_total bigint := 0; v_n int := 0; v_market text;
  it jsonb; v_qty int; v_color text; v_fit text; p record; v_code text; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_kind not in ('personal', 'wholesale') then raise exception 'Please try again'; end if;
  if jsonb_typeof(o->'items') is distinct from 'array' or jsonb_array_length(o->'items') not between 1 and 60 then raise exception 'Your bag is empty'; end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) < 9 then raise exception 'Please check the phone number'; end if;
  -- New: at most 5 orders from one phone number in the last hour (digits only, so "0911 22 33 44" = "0911223344").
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
    v_code := 'WIZ-' || (select string_agg(substr(abc, 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 5));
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
