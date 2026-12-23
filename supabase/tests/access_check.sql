-- Access check: who can see and change what. Safe to run on the live database:
-- everything runs inside one transaction that is undone at the end (rollback), so nothing is saved.
-- Run it in Supabase > SQL Editor, or with psql. Every line of the result should say 0 or "blocked",
-- except: sellers/products visible (the shop's public items) and track (an order's progress, no name or phone).
begin;
create function pg_temp.q(s text) returns text language plpgsql as $$
declare n text;
begin execute s into n; return n;
exception when others then return 'blocked: ' || sqlerrm;
end $$;
create temp table r(who text, what text, result text) on commit drop;
grant all on r to anon, authenticated;

-- A pretend buyer account places a real-looking order (undone at the end).
insert into auth.users(id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000bb', 'access-check@example.com', 'authenticated', 'authenticated');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000bb","role":"authenticated"}';
set local role authenticated;
insert into r values ('buyer', 'placed an order', pg_temp.q(format(
  'select public.place_order(%L::jsonb)',
  json_build_object('items', json_build_array(json_build_object('pid', (select id from public.products where active and review = 'approved' and colors = '[]' and sizes = '[]' order by id limit 1), 'qty', 1)), 'phone', '0911000000', 'name', 'Access Check')::text)));
reset role;

-- Someone who is not signed in.
set local role anon;
insert into r values
  ('not signed in', 'orders', pg_temp.q('select count(*)::text from public.orders')),
  ('not signed in', 'profiles', pg_temp.q('select count(*)::text from public.profiles')),
  ('not signed in', 'seller_accounts', pg_temp.q('select count(*)::text from public.seller_accounts')),
  ('not signed in', 'admins', pg_temp.q('select count(*)::text from public.admins')),
  ('not signed in', 'reviews (unapproved too)', pg_temp.q('select count(*)::text from public.reviews')),
  ('not signed in', 'order_messages', pg_temp.q('select count(*)::text from public.order_messages')),
  ('not signed in', 'seller-docs files', pg_temp.q('select count(*)::text from storage.objects where bucket_id = ''seller-docs''')),
  ('not signed in', 'change a price', pg_temp.q('with u as (update public.products set birr = 1 returning 1) select count(*)::text from u')),
  ('not signed in', 'change settings', pg_temp.q('with u as (update public.settings set pay_info = ''x'' returning 1) select count(*)::text from u')),
  ('not signed in', 'add an order directly', pg_temp.q('with u as (insert into public.orders(code, market, items, item_count, currency, estimate, phone) values (''WIZ-ZZZZ9'', ''th'', ''[{}]'', 1, ''ETB'', 1, ''0911223344'') returning 1) select count(*)::text from u')),
  ('not signed in', 'track (no name or phone)', pg_temp.q('select (public.track((select result from r where what = ''placed an order'')) ?| array[''name'', ''phone'', ''city''])::text')),
  ('not signed in', 'sellers visible (public)', pg_temp.q('select count(*)::text from public.sellers')),
  ('not signed in', 'products visible (public)', pg_temp.q('select count(*)::text from public.products'));
reset role;

-- Someone signed in who is not the buyer, not a seller and not staff.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}';
set local role authenticated;
insert into r values
  ('other account', 'orders', pg_temp.q('select count(*)::text from public.orders')),
  ('other account', 'profiles', pg_temp.q('select count(*)::text from public.profiles')),
  ('other account', 'is staff', pg_temp.q('select public.is_admin()::text')),
  ('other account', 'make itself staff', pg_temp.q('with u as (insert into public.admins(user_id) values (''00000000-0000-0000-0000-0000000000aa'') returning 1) select count(*)::text from u')),
  ('other account', 'mark an order paid', pg_temp.q('with u as (update public.orders set deposit_paid = true returning 1) select count(*)::text from u')),
  ('other account', 'approve a seller', pg_temp.q('with u as (update public.sellers set status = ''approved'' returning 1) select count(*)::text from u')),
  ('other account', 'read the buyer''s messages', pg_temp.q('select coalesce(public.order_thread((select result from r where what = ''placed an order''))->>''as'', ''none'')')),
  ('other account', 'write in the buyer''s messages', pg_temp.q('select public.post_order_message((select result from r where what = ''placed an order''), null, ''hi'')::text'));
reset role;

select * from r;
rollback;
