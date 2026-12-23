-- Made-up test data for the wiz-test database ONLY. Every name, number and item here is invented.
-- It refuses to run anywhere else: it checks this database's photo_base and that every account is @example.com.
-- Safe to run twice: it skips what is already there.
--
-- Before running it (see docs/test-database.md):
--   1. all files in supabase/migrations/ are in, including 20261223163000_photo_base_from_settings;
--   2. photo_base is set to wiz-test's own address;
--   3. three accounts exist (Supabase > wiz-test > Authentication > Add user, "Auto Confirm User" ticked):
--      staff@example.com, seller@example.com, buyer@example.com. example.com never reaches a real person.

-- 1. Stop unless this is wiz-test, and wiz-test has only made-up accounts.
do $$
begin
  if (select photo_base from public.settings where id = 1) is distinct from
     'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' then
    raise exception 'This is not wiz-test (settings.photo_base). Nothing was added.';
  end if;
  if exists (select 1 from auth.users where email is null or email not like '%@example.com') then
    raise exception 'This database has an account that is not @example.com. Nothing was added.';
  end if;
  if (select count(*) from auth.users
      where email in ('staff@example.com', 'seller@example.com', 'buyer@example.com')) <> 3 then
    raise exception 'Make the three test accounts first (staff@, seller@, buyer@example.com). Nothing was added.';
  end if;
end $$;

-- 2. Staff: staff@example.com can open the desk.
insert into public.admins (user_id, role)
select id, 'staff' from auth.users where email = 'staff@example.com'
on conflict (user_id) do nothing;

-- 3. A made-up shop, approved, owned by seller@example.com.
insert into public.sellers (name, slug, kind, status, source, about, city)
values ('Test Shop', 'test-shop', 'shop', 'approved', 'WIZ seller',
        'A made-up shop for testing. Not a real business.', 'Addis Ababa')
on conflict (slug) do nothing;

insert into public.seller_accounts (seller_id, owner, phone, sells)
select s.id, u.id, '0900 000 002', 'Made-up items for testing'
from public.sellers s, auth.users u
where s.slug = 'test-shop' and u.email = 'seller@example.com'
on conflict (seller_id) do nothing;

-- 4. The made-up buyer's account details.
insert into public.profiles (id, name, phone, city)
select id, 'Test Buyer', '0900 000 003', 'Addis Ababa' from auth.users where email = 'buyer@example.com'
on conflict (id) do nothing;

-- 5. Made-up items with a plain placeholder picture (the WIZ icon), no real brands or photos.
--    Three from the WIZ Market house shop (shipped from Thailand, 14 days), four from Test Shop (in Addis, 3 days).
insert into public.products
  (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, colors, sizes, days, wholesale, review, sort)
select s.id, x.market, x.shop, s.name, '', x.en, x.am, x.price, x.birr, x.size, x.cat, 'icon-512.png',
       x.colors::jsonb, x.sizes::jsonb, x.days, false, 'approved', x.sort
from (values
  ('wiz',       'th', 'Test',       'Test linen dress',    'ሙከራ ቀሚስ',      450, 3200, 's', 'dress', '["Blue","White"]', '["S","M","L"]',  14, 10),
  ('wiz',       'th', 'Test',       'Test running shoes',  'ሙከራ ጫማ',       900, 6100, 'm', 'shoes', '["Black"]',        '["40","41","42"]', 14, 20),
  ('wiz',       'th', 'Test',       'Test face cream',     'ሙከራ ክሬም',      250, 1900, 's', 'beauty', '[]',              '[]',               14, 30),
  ('test-shop', 'et', 'WIZ seller', 'Test cotton T-shirt', 'ሙከራ ቲሸርት',      0,  850, 's', 'other', '["Grey","Black"]',  '["M","L","XL"]',    3, 40),
  ('test-shop', 'et', 'WIZ seller', 'Test pyjama set',     'ሙከራ የእንቅልፍ ልብስ', 0, 1400, 's', 'sleep', '["Pink"]',         '["S","M"]',          3, 50),
  ('test-shop', 'et', 'WIZ seller', 'Test shoulder bag',   'ሙከራ ቦርሳ',       0, 1800, 's', 'bag',   '[]',                 '[]',                 3, 60),
  ('test-shop', 'et', 'WIZ seller', 'Test sports set',     'ሙከራ የስፖርት ልብስ', 0, 2300, 's', 'sport', '["Green"]',         '["M","L"]',          3, 70)
) as x(slug, market, shop, en, am, price, birr, size, cat, colors, sizes, days, sort)
join public.sellers s on s.slug = x.slug
where not exists (select 1 from public.products p where p.seller_id = s.id and p.en = x.en);
