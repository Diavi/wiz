#!/usr/bin/env bash
# Concurrency check: what happens when two people act at the SAME moment (issue #5, ChatGPT's review).
# The access check runs one step at a time, so it can't show this. This script opens several database connections
# at once and checks:
#   1. 8 orders from one phone number sent together: exactly 5 are saved, the other 3 are refused.
#   2. Staff hides an item while the seller presses Show in the same second: the item stays hidden.
#
# FOR A LOCAL COPY ONLY (a Postgres on this computer built from supabase/migrations/ and supabase/wiz-test/seed.sql).
# It refuses any database that isn't on this computer, so it can never reach wiz-test or live.
# It adds made-up rows and deletes exactly those rows at the end.
# Run: PGHOST=/tmp PGPORT=54329 PGUSER=postgres PGDATABASE=new bash supabase/tests/concurrency_check.sh
set -euo pipefail

case "${PGHOST:-}" in
  "" | /* | localhost | 127.0.0.1) ;;
  *) echo "Refused: PGHOST=$PGHOST is not this computer. This check only runs on a local copy." >&2; exit 1 ;;
esac

PSQL=(psql -X -q -At -v ON_ERROR_STOP=1)
PHONE=0911555000
SELLER_UID=00000000-0000-0000-0000-0000000000d1
STAFF_UID=00000000-0000-0000-0000-0000000000d2
SHOP_ID=00000000-0000-0000-0000-00000000dddd
cleanup() {
  "${PSQL[@]}" <<SQL || true
delete from public.orders where regexp_replace(phone, '\D', '', 'g') = '$PHONE';
delete from public.products where seller_id = '$SHOP_ID';
delete from public.seller_accounts where seller_id = '$SHOP_ID';
delete from public.sellers where id = '$SHOP_ID';
delete from public.admins where user_id = '$STAFF_UID';
delete from auth.users where id in ('$SELLER_UID', '$STAFF_UID');
SQL
  rm -rf "${WORK:-}"
}
trap cleanup EXIT
cleanup
WORK=$(mktemp -d)

# A made-up shop with one approved item, its seller, and a staff member.
ITEM=$("${PSQL[@]}" <<SQL
insert into auth.users (id, email, aud, role) values
  ('$SELLER_UID', 'concurrency-seller@example.com', 'authenticated', 'authenticated'),
  ('$STAFF_UID', 'concurrency-staff@example.com', 'authenticated', 'authenticated');
insert into public.admins (user_id) values ('$STAFF_UID');
insert into public.sellers (id, name, slug, kind, status, source, about, city)
values ('$SHOP_ID', 'Concurrency Shop', 'concurrency-shop', 'shop', 'approved', 'WIZ seller', 'Made up.', 'Addis Ababa');
insert into public.seller_accounts (seller_id, owner, phone, sells, doc_path)
values ('$SHOP_ID', '$SELLER_UID', '0900000099', 'Made up', '');
insert into public.products (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, colors, sizes, days, wholesale, review, sort)
values ('$SHOP_ID', 'et', 'WIZ seller', 'Concurrency Shop', '', 'Concurrency item', '', 0, 100, 's', 'other', 'icon-512.png', '[]', '[]', 3, false, 'approved', 9100)
returning id;
SQL
)

# 1. Eight orders at once. Each connection holds its order open for 1 second before saving it, so without the lock
#    every one of them would count 0 earlier orders and slip under the limit.
for i in $(seq 1 8); do
  "${PSQL[@]}" > "$WORK/order-$i.txt" 2>&1 <<SQL &
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.place_order('{"items":[{"pid":$ITEM,"qty":1}],"phone":"$PHONE","name":"Concurrency"}'::jsonb);
select pg_sleep(1);
commit;
SQL
done
wait || true
SAVED=$("${PSQL[@]}" -c "select count(*) from public.orders where regexp_replace(phone, '\D', '', 'g') = '$PHONE'")
REFUSED=$({ grep -l "You placed several orders" "$WORK"/order-*.txt || true; } | wc -l | tr -d ' ')

# 2. Staff hides the item and keeps the change open for 2 seconds; half a second in, the seller presses Show.
"${PSQL[@]}" > "$WORK/staff.txt" 2>&1 <<SQL &
begin;
select set_config('request.jwt.claims', '{"sub":"$STAFF_UID","role":"authenticated"}', true);
set local role authenticated;
update public.products set active = false where id = $ITEM;
select pg_sleep(2);
commit;
SQL
sleep 0.5
"${PSQL[@]}" > "$WORK/seller.txt" 2>&1 <<SQL || true
begin;
select set_config('request.jwt.claims', '{"sub":"$SELLER_UID","role":"authenticated"}', true);
set local role authenticated;
select public.seller_set_active($ITEM, true);
commit;
SQL
wait || true
ACTIVE=$("${PSQL[@]}" -c "select active from public.products where id = $ITEM")

echo "1. 8 orders from one phone at once: $SAVED saved, $REFUSED refused (expected 5 saved, 3 refused)"
echo "2. staff hid while the seller pressed Show: item active = $ACTIVE (expected f, still hidden)"
if [ "$SAVED" = 5 ] && [ "$REFUSED" = 3 ] && [ "$ACTIVE" = f ]; then
  echo "Concurrency check passed."
else
  echo "Concurrency check FAILED." >&2
  exit 1
fi
