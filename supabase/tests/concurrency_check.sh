#!/usr/bin/env bash
# Concurrency check: what happens when two people act at the SAME moment (issue #5, ChatGPT's review).
# The access check runs one step at a time, so it can't show this. This script opens several database connections
# at once and checks:
#   1. 8 orders from one phone number sent together: exactly 5 are saved, the other 3 are refused.
#   2. Staff hides an item while the seller presses Show in the same second: the seller's Show is refused
#      with the "staff hid this item" message, and the item stays hidden.
#
# FOR A DISPOSABLE LOCAL COPY ONLY: a Postgres on this computer built from supabase/migrations/ and
# supabase/wiz-test/seed.sql. It never runs on wiz-test or live. Before it adds or deletes anything it checks,
# inside the database itself, that:
#   - it is not a hosted Supabase database (hosted ones have the supabase_admin role; a local copy doesn't), and
#   - settings.photo_base is wiz-test's address, as the seed requires (live's is different).
# It adds made-up rows (one made-up shop, its seller, a staff member, one item and that item's orders) and at the
# end deletes exactly those rows: orders are found by the made-up shop, never by a phone number.
# Run: PGHOST=/tmp PGPORT=54329 PGUSER=postgres PGDATABASE=new bash supabase/tests/concurrency_check.sh
set -euo pipefail

case "${PGHOST:-}" in
  /* | localhost | 127.0.0.1) ;;
  *) echo "Refused: set PGHOST to this computer (a socket folder, localhost or 127.0.0.1). This check only runs on a local copy." >&2; exit 1 ;;
esac

PSQL=(psql -X -q -At -v ON_ERROR_STOP=1)
PHONE=0900000099
SELLER_UID=00000000-0000-0000-0000-0000000000d1
STAFF_UID=00000000-0000-0000-0000-0000000000d2
SHOP_ID=00000000-0000-0000-0000-00000000dddd
TEST_PHOTO_BASE=https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/

# The database check. It runs once before anything else, and again first thing in EVERY transaction below that
# writes or deletes (setting up, the 8 orders, staff's Hide, the seller's Show and the clean-up), so if it fails
# that transaction stops before it changes anything.
GUARD="do \$guard\$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    raise exception 'Refused: this is a hosted Supabase database, not a local copy. Nothing was changed.';
  end if;
  if (select photo_base from public.settings where id = 1) is distinct from '$TEST_PHOTO_BASE' then
    raise exception 'Refused: settings.photo_base is not the test address, so this may not be a test copy. Nothing was changed.';
  end if;
end \$guard\$;"

cleanup() {
  "${PSQL[@]}" <<SQL
begin;
$GUARD
delete from public.orders where items @> jsonb_build_array(jsonb_build_object('seller_id', '$SHOP_ID'));
delete from public.products where seller_id = '$SHOP_ID';
delete from public.seller_accounts where seller_id = '$SHOP_ID';
delete from public.sellers where id = '$SHOP_ID';
delete from public.admins where user_id = '$STAFF_UID';
delete from auth.users where id in ('$SELLER_UID', '$STAFF_UID');
commit;
SQL
}

# Check the database first: if this fails, the script stops before it changes anything.
"${PSQL[@]}" -c "$GUARD"
cleanup
WORK=$(mktemp -d)
trap 'cleanup || true; rm -rf "$WORK"' EXIT

# A made-up shop with one approved item, its seller, and a staff member.
ITEM=$("${PSQL[@]}" <<SQL | tail -n 1
begin;
$GUARD
insert into auth.users (id, email, aud, role) values
  ('$SELLER_UID', 'concurrency-seller@example.com', 'authenticated', 'authenticated'),
  ('$STAFF_UID', 'concurrency-staff@example.com', 'authenticated', 'authenticated');
insert into public.admins (user_id) values ('$STAFF_UID');
insert into public.sellers (id, name, slug, kind, status, source, about, city)
values ('$SHOP_ID', 'Concurrency Shop', 'concurrency-shop', 'shop', 'approved', 'WIZ seller', 'Made up.', 'Addis Ababa');
insert into public.seller_accounts (seller_id, owner, phone, sells, doc_path)
values ('$SHOP_ID', '$SELLER_UID', '0900000098', 'Made up', '');
insert into public.products (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, colors, sizes, days, wholesale, review, sort)
values ('$SHOP_ID', 'et', 'WIZ seller', 'Concurrency Shop', '', 'Concurrency item', '', 0, 100, 's', 'other', 'icon-512.png', '[]', '[]', 3, false, 'approved', 9100)
returning id;
commit;
SQL
)

# 1. Eight orders at once. Each connection holds its order open for 1 second before saving it, so without the lock
#    every one of them would count 0 earlier orders and slip under the limit.
for i in $(seq 1 8); do
  "${PSQL[@]}" > "$WORK/order-$i.txt" 2>&1 <<SQL &
begin;
$GUARD
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.place_order('{"items":[{"pid":$ITEM,"qty":1}],"phone":"$PHONE","name":"Concurrency"}'::jsonb);
select pg_sleep(1);
commit;
SQL
done
wait || true
SAVED=$("${PSQL[@]}" -c "select count(*) from public.orders where items @> jsonb_build_array(jsonb_build_object('seller_id', '$SHOP_ID'))")
REFUSED=$({ grep -l "You placed several orders" "$WORK"/order-*.txt || true; } | wc -l | tr -d ' ')

# 2. Staff hides the item and keeps the change open for 2 seconds; half a second in, the seller presses Show.
"${PSQL[@]}" > "$WORK/staff.txt" 2>&1 <<SQL &
begin;
$GUARD
select set_config('request.jwt.claims', '{"sub":"$STAFF_UID","role":"authenticated"}', true);
set local role authenticated;
update public.products set active = false where id = $ITEM;
select pg_sleep(2);
commit;
SQL
sleep 0.5
"${PSQL[@]}" > "$WORK/seller.txt" 2>&1 <<SQL || true
begin;
$GUARD
select set_config('request.jwt.claims', '{"sub":"$SELLER_UID","role":"authenticated"}', true);
set local role authenticated;
select public.seller_set_active($ITEM, true);
commit;
SQL
wait || true
ACTIVE=$("${PSQL[@]}" -c "select active from public.products where id = $ITEM")
if grep -q "WIZ staff hid this item" "$WORK/seller.txt"; then SELLER=refused; else SELLER=accepted; fi

echo "1. 8 orders from one phone at once: $SAVED saved, $REFUSED refused (expected 5 saved, 3 refused)"
echo "2. seller pressed Show while staff hid it: Show was $SELLER (expected refused), item active = $ACTIVE (expected f)"
if [ "$SAVED" = 5 ] && [ "$REFUSED" = 3 ] && [ "$SELLER" = refused ] && [ "$ACTIVE" = f ]; then
  echo "Concurrency check passed."
else
  echo "Concurrency check FAILED." >&2
  exit 1
fi
