-- Made-up test data for the wiz-test database ONLY. Every name, number and item here is invented.
-- It all runs as one transaction: if any check fails, nothing at all is added.
-- Safe to run twice: it skips what is already there.
--
-- Before running it (see docs/test-database.md):
--   1. Confirm in Supabase that the project is "wiz-test" (fjopinlzsdsvwwyapqsk).
--   2. Every file in supabase/migrations/ is in, and photo_base is set to wiz-test's own address.
--   3. Dav has made three accounts (wiz-test > Authentication > Users > Add user, "Auto Confirm User" ticked):
--      staff@example.com, seller@example.com, buyer@example.com. example.com never reaches a real person.
--   4. Paste each account's User UID (shown in the same Users list) into the three lines in step 2 below.
--      The file checks that each UID belongs to that exact account before giving it any role.

begin;

-- 1. Stop unless this is wiz-test, and wiz-test has only made-up accounts.
do $$
begin
  if (select system_identifier::text from pg_control_system()) <> '7720369675150186069' then
    raise exception 'This is not the wiz-test database server. Nothing was added.';
  end if;
  if (select photo_base from public.settings where id = 1) is distinct from
     'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' then
    raise exception 'This is not wiz-test (settings.photo_base). Nothing was added.';
  end if;
  if exists (select 1 from auth.users where email is null or email not like '%@example.com') then
    raise exception 'This database has an account that is not @example.com. Nothing was added.';
  end if;
end $$;

-- 2. The three test accounts: paste each User UID from Authentication > Users.
create temp table test_accounts (role text primary key, email text not null unique, uid text not null unique) on commit drop;
insert into test_accounts values
  ('staff',  'staff@example.com',  'PASTE-THE-STAFF-USER-UID'),
  ('seller', 'seller@example.com', 'PASTE-THE-SELLER-USER-UID'),
  ('buyer',  'buyer@example.com',  'PASTE-THE-BUYER-USER-UID');

-- Check each one: a real UID, that belongs to exactly that email, and was confirmed when it was made.
do $$
declare a record;
begin
  for a in select * from test_accounts order by role loop
    if a.uid !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Paste the User UID of % in step 2. Nothing was added.', a.email;
    end if;
    if not exists (select 1 from auth.users u where u.id = a.uid::uuid and u.email = a.email) then
      raise exception 'The UID given for % is not that account. Nothing was added.', a.email;
    end if;
    if exists (select 1 from auth.users u where u.id = a.uid::uuid and u.email_confirmed_at is null) then
      raise exception '% is not confirmed: make it with "Auto Confirm User" ticked. Nothing was added.', a.email;
    end if;
  end loop;
end $$;

-- 3. Staff: the staff account can open the desk.
insert into public.admins (user_id, role)
select uid::uuid, 'staff' from test_accounts where role = 'staff'
on conflict (user_id) do nothing;

-- 4. A made-up shop, approved, owned by the seller account.
insert into public.sellers (name, slug, kind, status, source, about, city)
values ('Test Shop', 'test-shop', 'shop', 'approved', 'WIZ seller',
        'A made-up shop for testing. Not a real business.', 'Addis Ababa')
on conflict (slug) do nothing;

insert into public.seller_accounts (seller_id, owner, phone, sells)
select s.id, a.uid::uuid, '0900 000 002', 'Made-up items for testing'
from public.sellers s, test_accounts a
where s.slug = 'test-shop' and a.role = 'seller'
on conflict (seller_id) do nothing;

-- 5. The made-up buyer's account details.
insert into public.profiles (id, name, phone, city)
select uid::uuid, 'Test Buyer', '0900 000 003', 'Addis Ababa' from test_accounts where role = 'buyer'
on conflict (id) do nothing;

-- 6. Made-up items with a plain placeholder picture (the WIZ icon), no real brands or photos.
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

commit;
