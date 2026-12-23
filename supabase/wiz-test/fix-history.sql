-- wiz-test only: make its list of applied migrations match the files in supabase/migrations/.
-- On 20 Dec the first 11 files went in as 5 grouped steps with other dates and names, so the Supabase CLI
-- (supabase db push) can't tell which files are already in. This rewrites that list only; no table changes.
-- Run it once, after every file up to 20261223163000 is in.

do $$
begin
  if (select photo_base from public.settings where id = 1) is distinct from
     'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' then
    raise exception 'This is not wiz-test (settings.photo_base). Nothing was changed.';
  end if;
end $$;

delete from supabase_migrations.schema_migrations;
insert into supabase_migrations.schema_migrations (version, name) values
  ('20261212103901', 'wiz_core_tables'),
  ('20261212103915', 'wiz_security_and_tracking'),
  ('20261212103929', 'wiz_tighten_is_admin'),
  ('20261212111125', 'pay_qr_and_track_deposit'),
  ('20261212120631', 'order_step_times'),
  ('20261216175742', 'orders_pay_ref'),
  ('20261216183911', 'reviews'),
  ('20261217045923', 'orders_kind_and_buyer_note'),
  ('20261217050341', 'sellers_and_products'),
  ('20261217051042', 'official_stores'),
  ('20261217051338', 'product_reviews'),
  ('20261217053806', 'accounts_and_seller_centre'),
  ('20261218045815', 'marketplace_birr_sellers_orders'),
  ('20261218045830', 'seller_orders_signed_in_only'),
  ('20261218050241', 'orders_only_through_place_order'),
  ('20261218053614', 'orders_market_prefers_abroad_and_my_orders_market'),
  ('20261218055558', 'order_messages_and_review_fit'),
  ('20261218055806', 'order_messages_owner_read_and_order'),
  ('20261220033652', 'lock_internal_functions'),
  ('20261223163000', 'photo_base_from_settings');
