-- Staff who can see and manage orders (you first; more staff or partner sellers later)
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff','seller')),
  created_at timestamptz not null default now()
);

-- Shop settings: prices, fees, markets. One row only.
create table public.settings (
  id int primary key default 1 check (id = 1),
  service int not null default 700,
  fee_s int not null default 0,
  fee_m int not null default 800,
  fee_l int not null default 2300,
  bulk jsonb not null default '[{"min":3,"off":5},{"min":6,"off":8}]',
  wholesale_min int not null default 10,
  bag_close text,
  bag_note text not null default '',
  pay_info text not null default '',
  partners jsonb not null default '[]',
  markets jsonb not null default '[{"id":"th","name":"Thailand","am":"ታይላንድ","cur":"THB","mult":7.75,"delivery":500,"open":true,"shops":["LazMall on Lazada","Shopee Mall","Shein"]},{"id":"cn","name":"China","am":"ቻይና","cur":"CNY","mult":0,"delivery":0,"open":false,"shops":["Taobao","Tmall","1688"]},{"id":"ae","name":"Dubai","am":"ዱባይ","cur":"AED","mult":0,"delivery":0,"open":false,"shops":["Amazon.ae","Noon","Namshi"]}]',
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- Orders: one order = one market, many items
create table public.orders (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^WIZ-[A-Z0-9]{5}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  market text not null check (char_length(market) <= 10),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 60),
  item_count int not null check (item_count between 1 and 1000),
  currency text not null check (char_length(currency) <= 5),
  estimate int not null check (estimate >= 0),
  final_price int check (final_price >= 0),
  deposit_paid boolean not null default false,
  step smallint not null default 0 check (step between 0 and 4),
  note text not null default '',
  name text not null default '' check (char_length(name) <= 100),
  phone text not null check (char_length(phone) between 5 and 30),
  city text not null default 'Addis Ababa' check (char_length(city) <= 60),
  seller_id uuid references public.admins(user_id) on delete set null
);
create index orders_created_at_idx on public.orders (created_at desc);
create index orders_market_step_idx on public.orders (market, step);
create index orders_seller_idx on public.orders (seller_id) where seller_id is not null;

-- Tracking photos, one or more per step
create table public.photos (
  id bigint generated always as identity primary key,
  code text not null references public.orders(code) on update cascade on delete cascade,
  step smallint not null check (step between 0 and 4),
  path text not null,
  created_at timestamptz not null default now()
);
create index photos_code_idx on public.photos (code);

-- Keep updated_at current
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();
