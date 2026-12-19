-- WIZ marketplace: sections 1-6 and 8 of wiz/marketplace.sql (section 7 runs after the new site is live)
alter table public.products add column if not exists wholesale boolean not null default true;
alter table public.products add column if not exists birr integer;
alter table public.products drop constraint if exists products_birr_check;
alter table public.products add constraint products_birr_check check (birr is null or birr between 1 and 10000000);
alter table public.products drop constraint if exists products_price_check;
alter table public.products add constraint products_price_check check (price >= 0);
alter table public.products add column if not exists days smallint;
alter table public.products drop constraint if exists products_days_check;
alter table public.products add constraint products_days_check check (days is null or days between 1 and 60);
update public.products p set days = 14
from public.sellers s where s.id = p.seller_id and s.kind in ('house', 'official') and p.days is null;
update public.products p
set birr = (ceil((p.price * (m->>'mult')::numeric
                  + case p.size when 'm' then s.fee_m when 'l' then s.fee_l else s.fee_s end
                  + s.service + coalesce((m->>'delivery')::numeric, 0)) / 50) * 50)::integer
from public.settings s, jsonb_array_elements(s.markets) m
where s.id = 1 and m->>'id' = p.market and (m->>'mult')::numeric > 0 and p.price > 0 and p.birr is null;

create or replace function public.seller_save_product(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $function$
declare uid uuid := (select auth.uid()); st public.sellers; pid bigint := nullif(p->>'id','')::bigint;
  v_en text := btrim(coalesce(p->>'en','')); v_am text := btrim(coalesce(p->>'am',''));
  v_birr numeric := nullif(p->>'birr','')::numeric; v_cat text := coalesce(p->>'cat','');
  v_img text := btrim(coalesce(p->>'img','')); v_colors jsonb := coalesce(p->'colors','[]'::jsonb); v_sizes jsonb := coalesce(p->'sizes','[]'::jsonb);
  v_ws boolean := coalesce((p->>'wholesale')::boolean, true);
  v_days numeric := nullif(p->>'days','')::numeric;
  prefix text;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select s.* into st from public.sellers s join public.seller_accounts a on a.seller_id = s.id where a.owner = uid;
  if not found then raise exception 'Apply to sell first'; end if;
  if st.status <> 'approved' then raise exception 'You can add items once your shop is approved'; end if;
  if char_length(v_en) < 3 or char_length(v_en) > 120 or char_length(v_am) > 120 then raise exception 'Item name: 3 to 120 letters'; end if;
  if v_birr is null or round(v_birr) < 1 or v_birr > 10000000 then raise exception 'Please check the price'; end if;
  if v_days is null or round(v_days) not between 1 and 60 then raise exception 'Please type the delivery days (1 to 60)'; end if;
  if v_cat not in ('dress','set','sleep','beauty','bag','shoes','sport','other') then raise exception 'Please pick a category'; end if;
  prefix := 'https://bbkzuzbkrxpvgunhigao.supabase.co/storage/v1/object/public/photos/sellers/' || uid::text || '/';
  if left(v_img, char_length(prefix)) <> prefix or v_img like '%..%' then raise exception 'Please add a photo of the item'; end if;
  if jsonb_typeof(v_colors) <> 'array' or jsonb_typeof(v_sizes) <> 'array' or jsonb_array_length(v_colors) > 20 or jsonb_array_length(v_sizes) > 20
     or exists (select 1 from jsonb_array_elements(v_colors || v_sizes) e where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 30)
  then raise exception 'Please check the colours and sizes'; end if;
  if pid is null then
    if (select count(*) from public.products where seller_id = st.id) >= 300 then raise exception 'You have the most items allowed for now'; end if;
    insert into public.products (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, link, colors, sizes, soldout, photos, active, review, sort, wholesale, days)
    values (st.id, 'et', 'WIZ seller', st.name, '', v_en, v_am, 0, round(v_birr), 's', v_cat, v_img, '', v_colors, v_sizes, '[]', false, true, 'pending', 1000, v_ws, round(v_days))
    returning id into pid;
  else
    update public.products set en = v_en, am = v_am, price = 0, birr = round(v_birr),
      cat = v_cat, img = v_img, colors = v_colors, sizes = v_sizes, wholesale = v_ws, days = round(v_days),
      store = st.name, review = 'pending', review_note = ''
    where id = pid and seller_id = st.id;
    if not found then raise exception 'Item not found'; end if;
  end if;
  return pid;
end $function$;

create or replace function public.seller_products() returns setof jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('id', p.id, 'en', p.en, 'am', p.am, 'birr', p.birr, 'cat', p.cat, 'img', p.img,
    'colors', p.colors, 'sizes', p.sizes, 'wholesale', p.wholesale, 'days', p.days, 'active', p.active, 'review', p.review, 'review_note', p.review_note, 'updated_at', p.updated_at)
  from public.products p join public.seller_accounts a on a.seller_id = p.seller_id
  where a.owner = (select auth.uid()) order by p.id desc;
$function$;

create or replace function public.place_order(o jsonb) returns text
language plpgsql security definer set search_path = '' as $function$
declare
  v_kind text := coalesce(nullif(o->>'kind', ''), 'personal');
  v_phone text := left(trim(coalesce(o->>'phone', '')), 30);
  v_items jsonb := '[]'; v_total bigint := 0; v_n int := 0; v_market text;
  it jsonb; v_qty int; v_color text; v_fit text; p record; v_code text; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_kind not in ('personal', 'wholesale') then raise exception 'Please try again'; end if;
  if jsonb_typeof(o->'items') is distinct from 'array' or jsonb_array_length(o->'items') not between 1 and 60 then raise exception 'Your bag is empty'; end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) < 9 then raise exception 'Please check the phone number'; end if;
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
    v_total := v_total + p.birr::bigint * v_qty; v_n := v_n + v_qty; v_market := coalesce(v_market, p.market);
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
revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;

alter table public.orders add column if not exists ready jsonb not null default '{}';

create or replace function public.seller_orders() returns setof jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('code', o.code, 'created_at', o.created_at, 'kind', o.kind, 'paid', o.deposit_paid, 'step', o.step,
    'ready_at', o.ready->>(a.seller_id::text),
    'lines', (select jsonb_agg(jsonb_build_object('pid', it->'pid', 'name', it->>'name', 'color', it->>'color', 'fit', it->>'fit',
                'qty', it->'qty', 'price', it->'price', 'days', it->'days'))
              from jsonb_array_elements(o.items) it where it->>'seller_id' = a.seller_id::text))
  from public.orders o join public.seller_accounts a on a.owner = (select auth.uid())
  where o.items @> jsonb_build_array(jsonb_build_object('seller_id', a.seller_id::text))
  order by o.created_at desc limit 200;
$function$;
revoke all on function public.seller_orders() from public;
grant execute on function public.seller_orders() to authenticated;

create or replace function public.seller_mark_ready(p_code text) returns timestamptz
language plpgsql security definer set search_path = '' as $function$
declare v_sid uuid; v_now timestamptz := now();
begin
  select a.seller_id into v_sid from public.seller_accounts a where a.owner = (select auth.uid());
  if v_sid is null then raise exception 'Please sign in to your Seller Centre'; end if;
  update public.orders o set ready = o.ready || jsonb_build_object(v_sid::text, v_now), updated_at = v_now
    where o.code = upper(trim(coalesce(p_code, ''))) and o.deposit_paid
      and o.items @> jsonb_build_array(jsonb_build_object('seller_id', v_sid::text))
      and not o.ready ? v_sid::text;
  if not found then raise exception 'This order is not paid yet, or it is already marked ready'; end if;
  return v_now;
end $function$;
revoke all on function public.seller_mark_ready(text) from public;
grant execute on function public.seller_mark_ready(text) to authenticated;
