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
    when 'order code' then result ~ '^WIZ-[A-Z0-9]{5}$'
    when 'more than 0' then result ~ '^[0-9]+$' and result::int > 0
    else result = expect
  end
$$;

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

-- 8. The verdict.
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
