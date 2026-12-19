-- Reviews for each product, from WIZ buyers who received it. Shown only after staff approve them.
create table public.product_reviews (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  code text not null references public.orders(code) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (length(body) <= 300),
  name text not null default '' check (length(name) <= 40),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (code, product_id)
);
create index product_reviews_product_idx on public.product_reviews (product_id) where approved;
alter table public.product_reviews enable row level security;
create policy product_reviews_staff_all on public.product_reviews for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- The catalog items inside one delivered order, with the buyer's review of each if any.
-- An item counts when the bag line carries the product's number (pid) or the product's link.
create or replace function public.order_products(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'en', p.en, 'am', p.am, 'img', p.img,
      'review', (select jsonb_build_object('stars', r.stars, 'approved', r.approved) from public.product_reviews r where r.code = o.code and r.product_id = p.id))
      order by p.id), '[]')
  from public.orders o join public.products p on exists (
    select 1 from jsonb_array_elements(o.items) i
    where (i->>'pid' ~ '^[0-9]{1,18}$' and (i->>'pid')::bigint = p.id) or (p.link <> '' and i->>'link' = p.link))
  where o.code = upper(trim(p_code)) and o.step = 4;
$$;

create or replace function public.submit_product_review(p_code text, p_product bigint, p_stars int, p_body text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := upper(trim(p_code)); r public.product_reviews;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Bad stars'; end if;
  if not exists (
    select 1 from public.orders o join public.products p on p.id = p_product
    where o.code = c and o.step = 4 and exists (
      select 1 from jsonb_array_elements(o.items) i
      where (i->>'pid' ~ '^[0-9]{1,18}$' and (i->>'pid')::bigint = p.id) or (p.link <> '' and i->>'link' = p.link)))
  then raise exception 'Not allowed'; end if;
  select * into r from public.product_reviews where code = c and product_id = p_product;
  if found and r.approved then raise exception 'Already published'; end if;
  insert into public.product_reviews (product_id, code, stars, body, name)
  values (p_product, c, p_stars, left(coalesce(trim(p_body), ''), 300), left(coalesce(trim(p_name), ''), 40))
  on conflict (code, product_id) do update set stars = excluded.stars, body = excluded.body, name = excluded.name, approved = false, created_at = now();
end $$;

-- Star average and count per product, from approved reviews only.
create or replace function public.product_ratings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', product_id, 'n', n, 'avg', a)), '[]')
  from (select product_id, count(*) n, round(avg(stars)::numeric, 1) a from public.product_reviews where approved group by product_id) s;
$$;

-- The newest approved reviews of one product.
create or replace function public.product_reviews_of(p_product bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('stars', stars, 'body', body, 'name', name, 'created_at', created_at) order by created_at desc), '[]')
  from (select * from public.product_reviews where approved and product_id = p_product order by created_at desc limit 20) s;
$$;
revoke all on function public.order_products(text), public.submit_product_review(text, bigint, int, text, text), public.product_ratings(), public.product_reviews_of(bigint) from public;
grant execute on function public.order_products(text), public.submit_product_review(text, bigint, int, text, text), public.product_ratings(), public.product_reviews_of(bigint) to anon, authenticated;
