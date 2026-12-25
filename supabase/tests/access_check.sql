-- Access check: who can see and change what. FOR THE TEST DATABASE (wiz-test) ONLY: never run it on live.
-- Run it after supabase/wiz-test/seed.sql, in Supabase > SQL Editor or with psql.
-- Everything runs in one transaction that is undone at the end (rollback), so nothing is saved.
--
-- Each line says what should happen ("expect") and what did ("result"):
--   blocked  the database refused: a permission denial (42501) or a WIZ rule (P0001), or nothing was seen or changed
--   0, false, none, an order code, more than 0: that exact kind of answer
-- Any other error (a typo, a missing table) is NOT counted as blocked: it fails the check.
-- At the end, the check stops with an error listing every line that didn't match, or says it passed.
begin;

-- 1. Stop unless this is wiz-test (the database server's own ID, and the photo address in settings).
do $$
begin
  if (select system_identifier::text from pg_control_system()) <> '7720369675150186069' then
    raise exception 'The access check only runs on wiz-test. This is another database: nothing was run.';
  end if;
  if (select photo_base from public.settings where id = 1) is distinct from
     'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' then
    raise exception 'The access check only runs on wiz-test (settings.photo_base): nothing was run.';
  end if;
end $$;

-- 2. Run one check and say how it ended, keeping permission denials apart from other errors.
create function pg_temp.q(s text) returns text language plpgsql as $$
declare n text;
begin
  execute s into n;
  return coalesce(n, 'null');
exception
  when insufficient_privilege then return 'denied: ' || sqlerrm;           -- 42501, also row level security
  when raise_exception then return 'refused: ' || sqlerrm;                 -- P0001, a WIZ rule said no
  when others then return 'ERROR ' || sqlstate || ': ' || sqlerrm;         -- anything else: unexpected
end $$;

-- 3. Does a result match what was expected?
create function pg_temp.ok(expect text, result text) returns boolean language sql immutable as $$
  select case expect
    when 'blocked' then result in ('0', 'false', 'none') or result like 'denied: %' or result like 'refused: %'
    when 'order code' then result ~ '^WIZ-[A-Z0-9]{8}$'
    when 'more than 0' then result ~ '^[0-9]+$' and result::int > 0
    else result = expect
  end
$$;

-- New functions start closed (issue #5), these three helpers too, so open them to the pretend visitors here.
grant execute on function pg_temp.q(text), pg_temp.ok(text, text) to anon, authenticated;

create temp table r (n serial, who text, what text, expect text, result text) on commit drop;
grant all on r to anon, authenticated;
grant usage on sequence r_n_seq to anon, authenticated;

-- 4. Who is asking. Before each group: back to the owner, then set ONLY that person's sign-in.
create function pg_temp.sign_in(sub text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claims',
                    case when sub is null then '{"role":"anon"}'
                         else json_build_object('sub', sub, 'role', 'authenticated')::text end, true);
$$;
grant execute on function pg_temp.sign_in(text) to anon, authenticated;

-- A pretend buyer account (undone at the end).
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000bb', 'access-check@example.com', 'authenticated', 'authenticated');

-- 5. The buyer places an order.
reset role;
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000bb');
set local role authenticated;
insert into r (who, what, expect, result) values ('buyer', 'placed an order', 'order code', pg_temp.q(format(
  'select public.place_order(%L::jsonb)',
  json_build_object('items', json_build_array(json_build_object('pid', (select id from public.products where active and review = 'approved' and colors = '[]' and sizes = '[]' order by id limit 1), 'qty', 1)), 'phone', '0900000009', 'name', 'Access Check')::text)));

-- 6. Someone who is not signed in.
reset role;
select pg_temp.sign_in(null);
set local role anon;
insert into r (who, what, expect, result) values
  ('not signed in', 'signed in as', 'none', pg_temp.q('select coalesce(auth.uid()::text, ''none'')')),
  ('not signed in', 'orders', 'blocked', pg_temp.q('select count(*)::text from public.orders')),
  ('not signed in', 'profiles', 'blocked', pg_temp.q('select count(*)::text from public.profiles')),
  ('not signed in', 'seller_accounts', 'blocked', pg_temp.q('select count(*)::text from public.seller_accounts')),
  ('not signed in', 'admins', 'blocked', pg_temp.q('select count(*)::text from public.admins')),
  ('not signed in', 'reviews (unapproved too)', 'blocked', pg_temp.q('select count(*)::text from public.reviews')),
  ('not signed in', 'order_messages', 'blocked', pg_temp.q('select count(*)::text from public.order_messages')),
  ('not signed in', 'seller-docs files', 'blocked', pg_temp.q('select count(*)::text from storage.objects where bucket_id = ''seller-docs''')),
  ('not signed in', 'change a price', 'blocked', pg_temp.q('with u as (update public.products set birr = 1 returning 1) select count(*)::text from u')),
  ('not signed in', 'change settings', 'blocked', pg_temp.q('with u as (update public.settings set pay_info = ''x'' returning 1) select count(*)::text from u')),
  ('not signed in', 'add an order directly', 'blocked', pg_temp.q('with u as (insert into public.orders(code, market, items, item_count, currency, estimate, phone) values (''WIZ-ZZZZ9'', ''th'', ''[{}]'', 1, ''ETB'', 1, ''0900000009'') returning 1) select count(*)::text from u')),
  ('not signed in', 'track shows name or phone', 'false', pg_temp.q('select (public.track((select result from r where what = ''placed an order'')) ?| array[''name'', ''phone'', ''city''])::text')),
  ('not signed in', 'sellers visible (public)', 'more than 0', pg_temp.q('select count(*)::text from public.sellers')),
  ('not signed in', 'products visible (public)', 'more than 0', pg_temp.q('select count(*)::text from public.products'));

-- 7. Someone signed in who is not the buyer, not a seller and not staff.
reset role;
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000aa');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('other account', 'signed in as', '00000000-0000-0000-0000-0000000000aa', pg_temp.q('select auth.uid()::text')),
  ('other account', 'orders', 'blocked', pg_temp.q('select count(*)::text from public.orders')),
  ('other account', 'profiles', 'blocked', pg_temp.q('select count(*)::text from public.profiles')),
  ('other account', 'is staff', 'false', pg_temp.q('select public.is_admin()::text')),
  ('other account', 'make itself staff', 'blocked', pg_temp.q('with u as (insert into public.admins(user_id) values (''00000000-0000-0000-0000-0000000000aa'') returning 1) select count(*)::text from u')),
  ('other account', 'mark an order paid', 'blocked', pg_temp.q('with u as (update public.orders set deposit_paid = true returning 1) select count(*)::text from u')),
  ('other account', 'approve a seller', 'blocked', pg_temp.q('with u as (update public.sellers set status = ''approved'' returning 1) select count(*)::text from u')),
  ('other account', 'read the buyer''s messages', 'blocked', pg_temp.q('select coalesce(public.order_thread((select result from r where what = ''placed an order''))->>''as'', ''none'')')),
  ('other account', 'write in the buyer''s messages', 'blocked', pg_temp.q('select public.post_order_message((select result from r where what = ''placed an order''), null, ''hi'')::text'));

-- 8. Two sellers must never see or change each other's shop.
--    Two pretend sellers, A and B, each with one item and one paid order, plus a private papers file and a
--    message for B (all undone at the end). Seller A then tries to reach each of seller B's things.
reset role;
select pg_temp.sign_in(null);
create temp table k (name text primary key, val text) on commit drop;
grant all on k to anon, authenticated;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'access-check-seller-a@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'access-check-seller-b@example.com', 'authenticated', 'authenticated');
insert into public.sellers (id, name, slug, kind, status, source, about, city) values
  ('00000000-0000-0000-0000-00000000aaaa', 'Access Check Shop A', 'access-check-a', 'shop', 'approved', 'WIZ seller', 'Made up.', 'Addis Ababa'),
  ('00000000-0000-0000-0000-00000000bbbb', 'Access Check Shop B', 'access-check-b', 'shop', 'approved', 'WIZ seller', 'Made up.', 'Addis Ababa');
insert into public.seller_accounts (seller_id, owner, phone, sells, doc_path) values
  ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000a1', '0900000011', 'Made up A', ''),
  ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000b1', '0900000012', 'Made up B', '00000000-0000-0000-0000-0000000000b1/licence.jpg');
with ins as (
  insert into public.products (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, colors, sizes, days, wholesale, review, sort)
  values ('00000000-0000-0000-0000-00000000aaaa', 'et', 'WIZ seller', 'Access Check Shop A', '', 'Access check item A', '', 0, 100, 's', 'other', 'icon-512.png', '[]', '[]', 3, false, 'approved', 9000),
         ('00000000-0000-0000-0000-00000000bbbb', 'et', 'WIZ seller', 'Access Check Shop B', '', 'Access check item B', '', 0, 200, 's', 'other', 'icon-512.png', '[]', '[]', 3, false, 'approved', 9001)
  returning id, en)
insert into k select case en when 'Access check item A' then 'item A' else 'item B' end, id::text from ins;
insert into storage.objects (bucket_id, name, owner)
values ('seller-docs', '00000000-0000-0000-0000-0000000000b1/licence.jpg', '00000000-0000-0000-0000-0000000000b1');

-- The pretend buyer orders one item from each shop, staff marks both paid, and B writes on its order.
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000bb');
set local role authenticated;
insert into k values
  ('order A', public.place_order(json_build_object('items', json_build_array(json_build_object('pid', (select val from k where name = 'item A')::bigint, 'qty', 1)), 'phone', '0900000009', 'name', 'Access Check')::jsonb)),
  ('order B', public.place_order(json_build_object('items', json_build_array(json_build_object('pid', (select val from k where name = 'item B')::bigint, 'qty', 1)), 'phone', '0900000009', 'name', 'Access Check')::jsonb));
reset role;
select pg_temp.sign_in(null);
update public.orders set deposit_paid = true where code in (select val from k where name in ('order A', 'order B'));
insert into public.order_messages (order_id, seller_id, sender, sender_id, body)
select o.id, '00000000-0000-0000-0000-00000000bbbb', 'seller', '00000000-0000-0000-0000-0000000000b1', 'Private note from shop B'
from public.orders o where o.code = (select val from k where name = 'order B');

-- Seller A signs in. The first three lines prove A still sees its own things, so a 0 below means blocked, not broken.
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('seller A', 'sees its own shop', 'Access Check Shop A', pg_temp.q('select public.seller_me()->>''name''')),
  ('seller A', 'sees its own item', '1', pg_temp.q(format('select count(*)::text from public.seller_products() x where (x->>''id'')::bigint = %s', (select val from k where name = 'item A')))),
  ('seller A', 'sees its own order', '1', pg_temp.q(format('select count(*)::text from public.seller_orders() x where x->>''code'' = %L', (select val from k where name = 'order A')))),
  ('seller A', 'B''s private details (phone, papers)', 'blocked', pg_temp.q('select count(*)::text from public.seller_accounts where seller_id = ''00000000-0000-0000-0000-00000000bbbb''')),
  ('seller A', 'B''s item in its own list', 'blocked', pg_temp.q(format('select count(*)::text from public.seller_products() x where (x->>''id'')::bigint = %s', (select val from k where name = 'item B')))),
  ('seller A', 'edit B''s item', 'blocked', pg_temp.q(format('select public.seller_save_product(%L::jsonb)::text', json_build_object('id', (select val from k where name = 'item B'), 'en', 'Taken over', 'am', '', 'birr', 1, 'days', 3, 'cat', 'other', 'img', (select photo_base from public.settings where id = 1) || 'sellers/00000000-0000-0000-0000-0000000000a1/x.jpg')::text))),
  ('seller A', 'hide B''s item', 'blocked', pg_temp.q(format('select public.seller_set_active(%s, false)::text', (select val from k where name = 'item B')))),
  ('seller A', 'change B''s price directly', 'blocked', pg_temp.q(format('with u as (update public.products set birr = 1 where id = %s returning 1) select count(*)::text from u', (select val from k where name = 'item B')))),
  ('seller A', 'B''s order in its own list', 'blocked', pg_temp.q(format('select count(*)::text from public.seller_orders() x where x->>''code'' = %L', (select val from k where name = 'order B')))),
  ('seller A', 'mark B''s order ready', 'blocked', pg_temp.q(format('select public.seller_mark_ready(%L)::text', (select val from k where name = 'order B')))),
  ('seller A', 'read B''s order messages', 'blocked', pg_temp.q(format('select coalesce(public.order_thread(%L)->>''as'', ''none'')', (select val from k where name = 'order B')))),
  ('seller A', 'B''s messages in the table', 'blocked', pg_temp.q('select count(*)::text from public.order_messages where seller_id = ''00000000-0000-0000-0000-00000000bbbb''')),
  ('seller A', 'B''s order in its message counts', 'false', pg_temp.q(format('select (public.message_counts() ? %L)::text', (select val from k where name = 'order B')))),
  ('seller A', 'write on B''s order', 'blocked', pg_temp.q(format('select public.post_order_message(%L, null, ''hi'')::text', (select val from k where name = 'order B')))),
  ('seller A', 'B''s private papers file', 'blocked', pg_temp.q('select count(*)::text from storage.objects where bucket_id = ''seller-docs'' and name like ''00000000-0000-0000-0000-0000000000b1/%''')),
  ('seller A', 'edit B''s shop page', 'blocked', pg_temp.q('with u as (update public.sellers set about = ''Taken over'' where id = ''00000000-0000-0000-0000-00000000bbbb'' returning 1) select count(*)::text from u'));

-- 9. Fixes from issue #5: staff's Hide sticks, a limit on orders, the payment number, new functions start closed.
--    A pretend staff member (undone at the end).
reset role;
select pg_temp.sign_in(null);
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000cc', 'access-check-staff@example.com', 'authenticated', 'authenticated');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000cc');

-- Seller A can still hide and show its own item.
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('seller A', 'hides its own item', 'done', pg_temp.q(format('select ''done'' from (select public.seller_set_active(%s, false)) s', (select val from k where name = 'item A')))),
  ('seller A', 'shows its own item again', 'done', pg_temp.q(format('select ''done'' from (select public.seller_set_active(%s, true)) s', (select val from k where name = 'item A'))));

-- Staff hides seller A's item on the desk; seller A must not be able to show it again.
reset role;
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000cc');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('staff', 'hides seller A''s item', '1', pg_temp.q(format('with u as (update public.products set active = false where id = %s returning 1) select count(*)::text from u', (select val from k where name = 'item A'))));
reset role;
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('seller A', 'shows an item staff hid', 'refused: WIZ staff hid this item. Please message WIZ to show it again.', pg_temp.q(format('select ''done'' from (select public.seller_set_active(%s, true)) s', (select val from k where name = 'item A'))));
reset role;
select pg_temp.sign_in(null);
insert into r (who, what, expect, result) values
  ('check', 'item staff hid is still hidden', 'false', pg_temp.q(format('select active::text from public.products where id = %s', (select val from k where name = 'item A'))));
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000cc');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('staff', 'shows seller A''s item again', '1', pg_temp.q(format('with u as (update public.products set active = true where id = %s returning 1) select count(*)::text from u', (select val from k where name = 'item A'))));
reset role;
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('seller A', 'hides it itself after staff showed it', 'done', pg_temp.q(format('select ''done'' from (select public.seller_set_active(%s, false)) s', (select val from k where name = 'item A'))));

-- Someone not signed in places orders from one phone number: 5 in an hour work, the 6th is refused
-- (also when the same number is typed with spaces).
reset role;
select pg_temp.sign_in(null);
set local role anon;
insert into r (who, what, expect, result) values
  ('not signed in', '5 orders from one phone in an hour', '5', pg_temp.q(format(
    'select count(public.place_order(%L::jsonb))::text from generate_series(1, 5)',
    json_build_object('items', json_build_array(json_build_object('pid', (select id from public.products where active and review = 'approved' and colors = '[]' and sizes = '[]' order by id limit 1), 'qty', 1)), 'phone', '0900000077', 'name', 'Access Check')::text))),
  ('not signed in', 'a 6th order from that phone', 'refused: You placed several orders in the last hour. Please wait a little, or message WIZ.', pg_temp.q(format(
    'select public.place_order(%L::jsonb)',
    json_build_object('items', json_build_array(json_build_object('pid', (select id from public.products where active and review = 'approved' and colors = '[]' and sizes = '[]' order by id limit 1), 'qty', 1)), 'phone', '0900 000 077', 'name', 'Access Check')::text)));

-- The payment number (ChatGPT's review): the first number sent is kept, a second one is refused, and Track shows
-- only its last 4 characters. Staff first gives the pretend buyer's order a final price, as on the desk.
reset role;
select pg_temp.sign_in(null);
update public.orders set final_price = 100 where code = (select result from r where what = 'placed an order');
insert into r (who, what, expect, result) values
  ('check', 'an old 5-character code still fits', '1', pg_temp.q('with u as (insert into public.orders(code, market, items, item_count, currency, estimate, phone) values (''WIZ-ABCDE'', ''et'', ''[{}]'', 1, ''ETB'', 1, ''0900000088'') returning 1) select count(*)::text from u'));
set local role anon;
insert into r (who, what, expect, result) values
  ('not signed in', 'sends a payment number', 'done', pg_temp.q(format('select ''done'' from (select public.submit_pay_ref(%L, ''FT9876543210'')) s', (select result from r where what = 'placed an order')))),
  ('not signed in', 'replaces the payment number', 'refused: number already sent', pg_temp.q(format('select ''done'' from (select public.submit_pay_ref(%L, ''FT0000000000'')) s', (select result from r where what = 'placed an order')))),
  ('not signed in', 'Track shows the payment number', '••••3210', pg_temp.q(format('select public.track(%L)->>''pay_ref''', (select result from r where what = 'placed an order'))));
-- Staff corrects a wrong number on the desk (the desk saves it straight into the order, which only staff may do).
reset role;
select pg_temp.sign_in(null);
insert into r (who, what, expect, result) values
  ('check', 'the first payment number is kept', 'FT9876543210', pg_temp.q(format('select pay_ref from public.orders where code = %L', (select result from r where what = 'placed an order'))));

select pg_temp.sign_in('00000000-0000-0000-0000-0000000000cc');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('staff', 'corrects the payment number', '1', pg_temp.q(format('with u as (update public.orders set pay_ref = ''FT1112223334'' where code = %L returning 1) select count(*)::text from u', (select result from r where what = 'placed an order'))));
reset role;
select pg_temp.sign_in(null);
insert into r (who, what, expect, result) values
  ('check', 'the corrected number is saved', 'FT1112223334', pg_temp.q(format('select pay_ref from public.orders where code = %L', (select result from r where what = 'placed an order'))));
select pg_temp.sign_in('00000000-0000-0000-0000-0000000000cc');
set local role authenticated;
insert into r (who, what, expect, result) values
  ('staff', 'clears a wrong payment number', '1', pg_temp.q(format('with u as (update public.orders set pay_ref = '''' where code = %L returning 1) select count(*)::text from u', (select result from r where what = 'placed an order'))));
reset role;
select pg_temp.sign_in(null);

-- A function added later starts closed; the shop's own visitor steps stay open.
reset role;
select pg_temp.sign_in(null);
create function public.zz_access_check_probe() returns int language sql as 'select 1';
insert into r (who, what, expect, result) values
  ('new function', 'visitors can run it', 'false', pg_temp.q('select has_function_privilege(''anon'', ''public.zz_access_check_probe()'', ''execute'')::text')),
  ('new function', 'signed-in users can run it', 'false', pg_temp.q('select has_function_privilege(''authenticated'', ''public.zz_access_check_probe()'', ''execute'')::text')),
  ('shop', 'visitors can still place an order', 'true', pg_temp.q('select has_function_privilege(''anon'', ''public.place_order(jsonb)'', ''execute'')::text')),
  ('shop', 'visitors can still track an order', 'true', pg_temp.q('select has_function_privilege(''anon'', ''public.track(text)'', ''execute'')::text'));

-- 10. The verdict.
reset role;
select pg_temp.sign_in(null);
select n, who, what, expect, result, pg_temp.ok(expect, result) as ok from r order by n;
do $$
declare bad text := (select string_agg(format('%s / %s: expected %s, got %s', who, what, expect, result), E'\n' order by n)
                     from r where not pg_temp.ok(expect, result));
begin
  if bad is not null then raise exception E'Access check FAILED:\n%', bad; end if;
  raise notice 'Access check passed: % lines.', (select count(*) from r);
end $$;

rollback;
