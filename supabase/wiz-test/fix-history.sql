-- wiz-test only: add the migration files to wiz-test's list of applied migrations, so the Supabase CLI
-- (supabase db push) can tell which files are already in. It changes that list only; no table changes.
--
-- On 20 Dec the first 11 files went in as 5 grouped steps with other dates and names. Those 5 rows are KEPT
-- as they are (nothing is deleted); a copy of the whole list is also saved first, just in case.
-- Each file is only marked applied after this checks that what the file makes really is in the database.
-- If any check fails, or this isn't wiz-test, nothing is changed at all (it all runs as one transaction).
-- Before running it: confirm in Supabase that the project is "wiz-test" (fjopinlzsdsvwwyapqsk).

begin;

-- 1. Stop unless this is wiz-test. Two separate checks:
--    - the database server's own ID, which Postgres sets when the server is created and nobody can edit;
--    - the photo address saved in this database's settings.
do $$
begin
  if (select system_identifier::text from pg_control_system()) <> '7720369675150186069' then
    raise exception 'This is not the wiz-test database server. Nothing was changed.';
  end if;
  if (select photo_base from public.settings where id = 1) is distinct from
     'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' then
    raise exception 'This is not wiz-test (settings.photo_base). Nothing was changed.';
  end if;
end $$;

-- 2. Each file, and one thing in the database that only exists once that file has run.
create temp table expected (version text primary key, name text not null, ran boolean not null) on commit drop;
insert into expected values
  ('20261212103901', 'wiz_core_tables', to_regclass('public.orders') is not null and to_regclass('public.admins') is not null),
  ('20261212103915', 'wiz_security_and_tracking', exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'settings' and policyname = 'settings_read')),
  ('20261212103929', 'wiz_tighten_is_admin', not has_function_privilege('anon', 'public.is_admin()', 'execute')),
  ('20261212111125', 'pay_qr_and_track_deposit', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name = 'pay_qr')),
  ('20261212120631', 'order_step_times', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'step_times')),
  ('20261216175742', 'orders_pay_ref', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'pay_ref')),
  ('20261216183911', 'reviews', to_regclass('public.reviews') is not null),
  ('20261217045923', 'orders_kind_and_buyer_note', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'buyer_note')),
  ('20261217050341', 'sellers_and_products', to_regclass('public.products') is not null),
  ('20261217051042', 'official_stores', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'sellers' and column_name = 'slug')),
  ('20261217051338', 'product_reviews', to_regclass('public.product_reviews') is not null),
  ('20261217053806', 'accounts_and_seller_centre', to_regclass('public.profiles') is not null and to_regclass('public.seller_accounts') is not null),
  ('20261218045815', 'marketplace_birr_sellers_orders', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'birr')),
  ('20261218045830', 'seller_orders_signed_in_only', to_regprocedure('public.seller_orders()') is not null and not has_function_privilege('anon', 'public.seller_orders()', 'execute')),
  ('20261218050241', 'orders_only_through_place_order', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'orders' and policyname = 'orders_insert')),
  ('20261218053614', 'orders_market_prefers_abroad_and_my_orders_market', coalesce(pg_get_functiondef(to_regprocedure('public.place_order(jsonb)')) like '%v_market = ''et'' then p.market%', false)),
  ('20261218055558', 'order_messages_and_review_fit', to_regclass('public.order_messages') is not null),
  ('20261218055806', 'order_messages_owner_read_and_order', to_regprocedure('public.owns_order(bigint)') is not null),
  ('20261220033652', 'lock_internal_functions', to_regprocedure('public.orders_stamp()') is not null and not has_function_privilege('anon', 'public.orders_stamp()', 'execute')),
  ('20261223163000', 'photo_base_from_settings', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name = 'photo_base'));

-- 3. Stop, changing nothing, if any file's work isn't in the database.
do $$
declare missing text := (select string_agg(version || '_' || name, ', ' order by version) from expected where not ran);
begin
  if missing is not null then
    raise exception 'These migrations have not run on wiz-test, so nothing was changed: %', missing;
  end if;
end $$;

-- 4. Save a copy of the list as it is now (kept; never deleted by this file).
create table if not exists supabase_migrations.schema_migrations_before_20261223 as
  select * from supabase_migrations.schema_migrations;

-- 5. Add each file that isn't listed yet. Rows already there, the 5 grouped ones included, are left alone.
insert into supabase_migrations.schema_migrations (version, name)
select version, name from expected
on conflict (version) do nothing;

-- 6. What the list holds now.
select version, name from supabase_migrations.schema_migrations order by version;

commit;
