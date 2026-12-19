-- Sellers: who sells on WIZ. WIZ itself is the first seller. Others join later through the seller page.
create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'pending' check (status in ('pending','approved','paused')),
  is_house boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index sellers_one_house on public.sellers (is_house) where is_house;

-- Products: what buyers see on the shop. Only staff can add or change them for now.
create table public.products (
  id bigint generated always as identity primary key,
  seller_id uuid not null references public.sellers(id),
  market text not null default 'th',
  shop text not null default 'Shopee',
  store text not null default '',
  brand text not null default '',
  en text not null check (char_length(en) between 1 and 160),
  am text not null default '',
  price numeric not null check (price > 0),
  size text not null default 's' check (size in ('s','m','l')),
  cat text not null default '',
  rating numeric check (rating between 0 and 5),
  reviews integer check (reviews >= 0),
  sold integer check (sold >= 0),
  photos boolean not null default false,
  img text not null default '',
  link text not null default '' check (link = '' or link ~ '^https://'),
  checked date,
  colors jsonb not null default '[]'::jsonb check (jsonb_typeof(colors) = 'array'),
  sizes jsonb not null default '[]'::jsonb check (jsonb_typeof(sizes) = 'array'),
  soldout jsonb not null default '[]'::jsonb check (jsonb_typeof(soldout) = 'array'),
  addis integer check (addis >= 0),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_seller_idx on public.products (seller_id);
create index products_list_idx on public.products (active, sort, id);

alter table public.sellers enable row level security;
alter table public.products enable row level security;

-- Anyone can see approved sellers' names and their active products. Staff see and change everything.
create policy sellers_public_read on public.sellers for select to anon, authenticated using (status = 'approved');
create policy sellers_staff_all on public.sellers for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy products_public_read on public.products for select to anon, authenticated
  using (active and exists (select 1 from public.sellers s where s.id = seller_id and s.status = 'approved'));
create policy products_staff_all on public.products for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Keep updated_at current on every change.
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();

insert into public.sellers (name, status, is_house) values ('WIZ Market', 'approved', true);
