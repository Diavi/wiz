-- 1. Order messages: one row per message, tied to an order and, when it is for a shop, to that shop.
create table public.order_messages (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  seller_id uuid references public.sellers(id) on delete set null,
  sender text not null check (sender in ('buyer', 'seller', 'staff')),
  sender_id uuid,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index order_messages_order_idx on public.order_messages (order_id, created_at);
create index order_messages_seller_idx on public.order_messages (seller_id, created_at);
alter table public.order_messages enable row level security;

create policy order_messages_read on public.order_messages for select to authenticated using (
  (select public.is_admin())
  or exists (select 1 from public.orders o where o.id = order_messages.order_id and o.user_id = (select auth.uid()))
  or (seller_id is not null and exists (select 1 from public.seller_accounts a where a.owner = (select auth.uid()) and a.seller_id = order_messages.seller_id))
);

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
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'from', m.sender, 'shop', s.name, 'seller_id', m.seller_id, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]')
             from public.order_messages m left join public.sellers s on s.id = m.seller_id
             where m.order_id = o.id and (v_as <> 'seller' or m.seller_id = v_sid)));
end $$;

create or replace function public.post_order_message(p_code text, p_shop uuid, p_body text)
returns void language plpgsql security definer set search_path to '' as $$
declare o public.orders; me uuid := (select auth.uid()); v_as text; v_sid uuid; v_shop uuid := p_shop; b text := left(trim(coalesce(p_body, '')), 500);
begin
  if me is null then raise exception 'Please sign in first'; end if;
  if b = '' then raise exception 'Please type a message'; end if;
  select * into o from public.orders where code = upper(trim(coalesce(p_code, '')));
  if not found then raise exception 'Order not found'; end if;
  if o.user_id = me then v_as := 'buyer';
  elsif (select public.is_admin()) then v_as := 'staff';
  else
    select a.seller_id into v_sid from public.seller_accounts a where a.owner = me;
    if v_sid is null or not o.items @> jsonb_build_array(jsonb_build_object('seller_id', v_sid::text)) then raise exception 'Not allowed'; end if;
    v_as := 'seller'; v_shop := v_sid;
  end if;
  if v_shop is not null then
    if not o.items @> jsonb_build_array(jsonb_build_object('seller_id', v_shop::text)) then raise exception 'Not allowed'; end if;
    if v_as <> 'seller' and exists (select 1 from public.sellers where id = v_shop and is_house) then v_shop := null; end if;
  end if;
  if (select count(*) from public.order_messages where order_id = o.id and sender_id = me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many messages. Please wait a little.';
  end if;
  insert into public.order_messages (order_id, seller_id, sender, sender_id, body) values (o.id, v_shop, v_as, me, b);
end $$;

create or replace function public.message_counts()
returns jsonb language sql stable security definer set search_path to '' as $$
  with me as (select (select public.is_admin()) adm,
                     (select a.seller_id from public.seller_accounts a where a.owner = (select auth.uid())) sid),
  m as (select o.code, mm.sender, mm.created_at from public.order_messages mm join public.orders o on o.id = mm.order_id, me
        where me.adm or (me.sid is not null and mm.seller_id = me.sid))
  select coalesce(jsonb_object_agg(code, jsonb_build_object('n', n, 'wait', last_sender = 'buyer')), '{}')
  from (select code, count(*) n, (array_agg(sender order by created_at desc))[1] last_sender from m group by code) x;
$$;

revoke all on table public.order_messages from anon;
revoke insert, update, delete on table public.order_messages from authenticated;
revoke execute on function public.order_thread(text), public.post_order_message(text, uuid, text), public.message_counts() from public, anon;
grant execute on function public.order_thread(text), public.post_order_message(text, uuid, text), public.message_counts() to authenticated;

-- 2. Reviews: an optional size note, shown on the item.
alter table public.product_reviews add column fit text check (fit in ('small', 'true', 'large'));

drop function public.submit_product_review(text, bigint, integer, text, text);
create function public.submit_product_review(p_code text, p_product bigint, p_stars integer, p_body text, p_name text, p_fit text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare c text := upper(trim(p_code)); r public.product_reviews; f text := nullif(trim(coalesce(p_fit, '')), '');
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Bad stars'; end if;
  if f is not null and f not in ('small', 'true', 'large') then raise exception 'Bad size note'; end if;
  if not exists (
    select 1 from public.orders o join public.products p on p.id = p_product
    where o.code = c and o.step = 4 and exists (
      select 1 from jsonb_array_elements(o.items) i
      where (i->>'pid' ~ '^[0-9]{1,18}$' and (i->>'pid')::bigint = p.id) or (p.link <> '' and i->>'link' = p.link)))
  then raise exception 'Not allowed'; end if;
  select * into r from public.product_reviews where code = c and product_id = p_product;
  if found and r.approved then raise exception 'Already published'; end if;
  insert into public.product_reviews (product_id, code, stars, body, name, fit)
  values (p_product, c, p_stars, left(coalesce(trim(p_body), ''), 300), left(coalesce(trim(p_name), ''), 40), f)
  on conflict (code, product_id) do update set stars = excluded.stars, body = excluded.body, name = excluded.name, fit = excluded.fit, approved = false, created_at = now();
end $$;
grant execute on function public.submit_product_review(text, bigint, integer, text, text, text) to anon, authenticated;

create or replace function public.product_reviews_of(p_product bigint)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('stars', stars, 'body', body, 'name', name, 'fit', fit, 'created_at', created_at) order by created_at desc), '[]')
  from (select * from public.product_reviews where approved and product_id = p_product order by created_at desc limit 20) s;
$$;

create or replace function public.order_products(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'en', p.en, 'am', p.am, 'img', p.img, 'sizes', p.sizes,
      'review', (select jsonb_build_object('stars', r.stars, 'approved', r.approved, 'fit', r.fit) from public.product_reviews r where r.code = o.code and r.product_id = p.id))
      order by p.id), '[]')
  from public.orders o join public.products p on exists (
    select 1 from jsonb_array_elements(o.items) i
    where (i->>'pid' ~ '^[0-9]{1,18}$' and (i->>'pid')::bigint = p.id) or (p.link <> '' and i->>'link' = p.link))
  where o.code = upper(trim(p_code)) and o.step = 4;
$$;

create or replace function public.product_ratings()
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', product_id, 'n', n, 'avg', a, 'small', fs, 'true', ft, 'large', fl)), '[]')
  from (select product_id, count(*) n, round(avg(stars)::numeric, 1) a,
          count(*) filter (where fit = 'small') fs, count(*) filter (where fit = 'true') ft, count(*) filter (where fit = 'large') fl
        from public.product_reviews where approved group by product_id) s;
$$;
