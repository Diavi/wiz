-- WIZ: buyer accounts and the seller centre.
-- Everything here is new or widened; the live shop keeps working the same until the new pages go live.

-- 1. BUYER PROFILES: one row per account, only its owner (and staff) can see it.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  phone text not null default '' check (char_length(phone) <= 30),
  city text not null default '' check (char_length(city) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy profiles_own_read on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_own_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- 2. ORDERS remember the account that placed them (empty for guests).
alter table public.orders add column user_id uuid default auth.uid() references auth.users(id) on delete set null;
create index orders_user_idx on public.orders (user_id) where user_id is not null;
drop policy orders_insert on public.orders;
create policy orders_insert on public.orders for insert to anon, authenticated
  with check (step = 0 and final_price is null and deposit_paid = false and note = '' and seller_id is null
              and (user_id is null or user_id = (select auth.uid())));

-- A signed-in buyer's own orders, newest first.
create function public.my_orders() returns table (code text, created_at timestamptz, step smallint, item_count int, estimate int, final_price int, currency text, kind text, deposit_paid boolean)
language sql stable security definer set search_path = '' as $$
  select o.code, o.created_at, o.step, o.item_count, o.estimate, o.final_price, o.currency, o.kind, o.deposit_paid
  from public.orders o where o.user_id = (select auth.uid()) order by o.created_at desc limit 50;
$$;
revoke execute on function public.my_orders() from public, anon;
grant execute on function public.my_orders() to authenticated;

-- 3. SELLERS: a store can now be turned down, and has a short public "about" and city.
alter table public.sellers drop constraint sellers_status_check;
alter table public.sellers add constraint sellers_status_check check (status in ('pending','approved','paused','rejected'));
alter table public.sellers add column about text not null default '' check (char_length(about) <= 300);
alter table public.sellers add column city text not null default '' check (char_length(city) <= 60);

-- Private seller details: who owns the store, their phone and the shop/licence photo. Never public.
create table public.seller_accounts (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  owner uuid not null unique references auth.users(id) on delete cascade,
  phone text not null check (char_length(phone) between 6 and 30),
  sells text not null default '' check (char_length(sells) <= 200),
  doc_path text not null default '' check (char_length(doc_path) <= 200),
  staff_note text not null default '' check (char_length(staff_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.seller_accounts enable row level security;
create policy seller_accounts_own_read on public.seller_accounts for select to authenticated using (owner = (select auth.uid()));
create policy seller_accounts_staff_all on public.seller_accounts for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create trigger seller_accounts_touch before update on public.seller_accounts for each row execute function public.touch_updated_at();

-- 4. PRODUCTS from sellers wait for staff: only "approved" items show in the shop.
alter table public.products add column review text not null default 'approved' check (review in ('pending','approved','rejected'));
alter table public.products add column review_note text not null default '' check (char_length(review_note) <= 300);
drop policy products_public_read on public.products;
create policy products_public_read on public.products for select to anon, authenticated
  using (active and review = 'approved' and exists (select 1 from public.sellers s where s.id = products.seller_id and s.status = 'approved'));
create index products_review_idx on public.products (review) where review <> 'approved';

-- 5. SELLER FUNCTIONS. They always act on the caller's own store, so nobody can touch another seller's data.
create function public.seller_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'name', s.name, 'slug', s.slug, 'status', s.status, 'about', s.about, 'city', s.city,
    'phone', a.phone, 'sells', a.sells, 'doc_path', a.doc_path, 'staff_note', a.staff_note, 'created_at', s.created_at)
  from public.seller_accounts a join public.sellers s on s.id = a.seller_id where a.owner = (select auth.uid());
$$;

-- Apply to sell, or fix the application. Once approved, only about, city and phone can change (the name stays as staff approved it).
create function public.seller_apply(p_name text, p_phone text, p_city text, p_sells text, p_about text, p_doc text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); acc public.seller_accounts; st public.sellers; base text; v_slug text; n int := 1;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  p_name := btrim(coalesce(p_name,'')); p_phone := btrim(coalesce(p_phone,'')); p_city := btrim(coalesce(p_city,''));
  p_sells := btrim(coalesce(p_sells,'')); p_about := btrim(coalesce(p_about,'')); p_doc := btrim(coalesce(p_doc,''));
  if char_length(p_phone) < 6 or char_length(p_phone) > 30 then raise exception 'Please check the phone number'; end if;
  if char_length(p_city) > 60 or char_length(p_sells) > 200 or char_length(p_about) > 300 then raise exception 'Some text is too long'; end if;
  select * into acc from public.seller_accounts where owner = uid;
  if found then
    select * into st from public.sellers where id = acc.seller_id;
    if st.status = 'approved' or st.status = 'paused' then
      update public.sellers set about = p_about, city = p_city where id = st.id;
      update public.seller_accounts set phone = p_phone, sells = p_sells where seller_id = st.id;
      return public.seller_me();
    end if;
  end if;
  if char_length(p_name) < 2 or char_length(p_name) > 60 then raise exception 'Shop name: 2 to 60 letters'; end if;
  if p_name ~* '\mofficial\M' then raise exception 'Shop names cannot say official'; end if;
  if p_doc = '' or p_doc not like uid::text || '/%' or p_doc like '%..%' then raise exception 'Please add a photo of your shop or trade licence'; end if;
  if acc.seller_id is not null then
    update public.sellers set name = p_name, about = p_about, city = p_city, status = 'pending' where id = acc.seller_id;
    update public.seller_accounts set phone = p_phone, sells = p_sells, doc_path = p_doc where seller_id = acc.seller_id;
  else
    base := trim(both '-' from regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'));
    if base = '' then base := 'shop'; end if;
    base := left(base, 34); v_slug := base;
    while exists (select 1 from public.sellers s2 where s2.slug = v_slug) or v_slug in ('wiz','shop','admin','seller','store','official') loop
      n := n + 1; v_slug := base || '-' || n;
    end loop;
    insert into public.sellers (name, slug, kind, status, source, about, city) values (p_name, v_slug, 'shop', 'pending', 'WIZ seller', p_about, p_city) returning * into st;
    insert into public.seller_accounts (seller_id, owner, phone, sells, doc_path) values (st.id, uid, p_phone, p_sells, p_doc);
  end if;
  return public.seller_me();
end $$;

-- The seller's own items, with where each stands with staff.
create function public.seller_products() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'en', p.en, 'am', p.am, 'price', p.price, 'size', p.size, 'cat', p.cat, 'img', p.img,
    'colors', p.colors, 'sizes', p.sizes, 'active', p.active, 'review', p.review, 'review_note', p.review_note, 'updated_at', p.updated_at)
  from public.products p join public.seller_accounts a on a.seller_id = p.seller_id
  where a.owner = (select auth.uid()) order by p.id desc;
$$;

-- Add or change an item. Every change goes back to staff before it shows in the shop.
create function public.seller_save_product(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); st public.sellers; pid bigint := nullif(p->>'id','')::bigint;
  v_en text := btrim(coalesce(p->>'en','')); v_am text := btrim(coalesce(p->>'am',''));
  v_price numeric := nullif(p->>'price','')::numeric; v_size text := coalesce(p->>'size','s'); v_cat text := coalesce(p->>'cat','');
  v_img text := btrim(coalesce(p->>'img','')); v_colors jsonb := coalesce(p->'colors','[]'::jsonb); v_sizes jsonb := coalesce(p->'sizes','[]'::jsonb);
  prefix text;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select s.* into st from public.sellers s join public.seller_accounts a on a.seller_id = s.id where a.owner = uid;
  if not found then raise exception 'Apply to sell first'; end if;
  if st.status <> 'approved' then raise exception 'You can add items once your shop is approved'; end if;
  if char_length(v_en) < 3 or char_length(v_en) > 120 or char_length(v_am) > 120 then raise exception 'Item name: 3 to 120 letters'; end if;
  if v_price is null or v_price <= 0 or v_price > 1000000 then raise exception 'Please check the price'; end if;
  if v_size not in ('s','m','l') then raise exception 'Please pick the weight'; end if;
  if v_cat not in ('dress','set','sleep','beauty','bag','shoes','sport','other') then raise exception 'Please pick a category'; end if;
  prefix := 'https://bbkzuzbkrxpvgunhigao.supabase.co/storage/v1/object/public/photos/sellers/' || uid::text || '/';
  if left(v_img, char_length(prefix)) <> prefix or v_img like '%..%' then raise exception 'Please add a photo of the item'; end if;
  if jsonb_typeof(v_colors) <> 'array' or jsonb_typeof(v_sizes) <> 'array' or jsonb_array_length(v_colors) > 20 or jsonb_array_length(v_sizes) > 20
     or exists (select 1 from jsonb_array_elements(v_colors || v_sizes) e where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 30)
  then raise exception 'Please check the colours and sizes'; end if;
  if pid is null then
    if (select count(*) from public.products where seller_id = st.id) >= 300 then raise exception 'You have the most items allowed for now'; end if;
    insert into public.products (seller_id, market, shop, store, brand, en, am, price, size, cat, img, link, colors, sizes, soldout, photos, active, review, sort)
    values (st.id, 'th', 'WIZ seller', st.name, '', v_en, v_am, v_price, v_size, v_cat, v_img, '', v_colors, v_sizes, '[]', false, true, 'pending', 1000)
    returning id into pid;
  else
    update public.products set en = v_en, am = v_am, price = v_price, size = v_size,
      cat = v_cat, img = v_img, colors = v_colors, sizes = v_sizes,
      store = st.name, review = 'pending', review_note = ''
    where id = pid and seller_id = st.id;
    if not found then raise exception 'Item not found'; end if;
  end if;
  return pid;
end $$;

-- Show or hide one of your items in the shop (hiding needs no check by staff).
create function public.seller_set_active(p_id bigint, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.products p set active = coalesce(p_active, false)
  from public.seller_accounts a where a.seller_id = p.seller_id and a.owner = (select auth.uid()) and p.id = p_id;
  if not found then raise exception 'Item not found'; end if;
end $$;

revoke execute on function public.seller_me(), public.seller_apply(text,text,text,text,text,text), public.seller_products(),
  public.seller_save_product(jsonb), public.seller_set_active(bigint,boolean) from public, anon;
grant execute on function public.seller_me(), public.seller_apply(text,text,text,text,text,text), public.seller_products(),
  public.seller_save_product(jsonb), public.seller_set_active(bigint,boolean) to authenticated;

-- 6. FILES. Shop/licence photos go to a private folder: only the seller and staff can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seller-docs', 'seller-docs', false, 5242880, array['image/jpeg','image/png','image/webp']);
create policy seller_docs_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'seller-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy seller_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'seller-docs' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
-- Item photos from sellers go in the public photos folder, under sellers/<their account>/.
create policy photos_seller_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = 'sellers' and (storage.foldername(name))[2] = (select auth.uid())::text);
