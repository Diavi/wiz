// Checks the wiz-test files in supabase/wiz-test/ against the migrations, so they can't drift apart.
// These read the files only; nothing connects to a database. Run: npm test
import {test} from "node:test";
import assert from "node:assert/strict";
import {readdirSync, readFileSync} from "node:fs";
import {LIVE_REF, TEST_REF} from "../tools/db-target.js";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url))
  .filter(f => f.endsWith(".sql"))
  .sort();
// fix-history.sql was a one-time repair of wiz-test's history for the first 20 files (up to 23 Dec). Files added
// later are recorded when each one is applied, so they don't belong in it.
const HISTORY_FIXED_UP_TO = "20261223163000_photo_base_from_settings.sql";
const historyFixed = migrations.filter(f => f <= HISTORY_FIXED_UP_TO);

test("fix-history.sql lists every migration file up to 23 Dec, in order, with its exact name", () => {
  const listed = [...read("supabase/wiz-test/fix-history.sql").matchAll(/\('(\d{14})', '([a-z0-9_]+)',/g)].map(
    m => `${m[1]}_${m[2]}.sql`
  );
  assert.equal(historyFixed.length, 20);
  assert.deepEqual(listed, historyFixed);
});

const WIZ_TEST_SERVER_ID = "7720369675150186069";
const GUARDED = ["supabase/wiz-test/seed.sql", "supabase/wiz-test/fix-history.sql", "supabase/tests/access_check.sql"];

test("the wiz-test files and the access check refuse to run unless the database is wiz-test", () => {
  for (const f of GUARDED) {
    const sql = read(f);
    assert.ok(sql.includes(`https://${TEST_REF}.supabase.co/storage/v1/object/public/photos/`), f);
    assert.ok(sql.includes(`<> '${WIZ_TEST_SERVER_ID}'`), `${f}: checks the database server's own ID`);
    assert.ok(sql.indexOf("raise exception") < sql.search(/\n(insert|delete)/), `${f}: the check comes first`);
    assert.ok(!sql.includes(LIVE_REF), `${f} must not name the live database`);
  }
});

test("the seed only uses made-up @example.com accounts", () => {
  const emails = read("supabase/wiz-test/seed.sql").match(/[\w.+-]+@[\w.-]+\.\w+/g);
  assert.ok(emails.length >= 3);
  for (const e of emails) assert.match(e, /@example\.com$/, e);
});

test("no new migration writes in the live database's address (only the two old ones from 17 and 18 Dec)", () => {
  const withLive = migrations.filter(f => read("supabase/migrations/" + f).includes(LIVE_REF));
  assert.deepEqual(withLive, [
    "20261217053806_accounts_and_seller_centre.sql",
    "20261218045815_marketplace_birr_sellers_orders.sql"
  ]);
});

test("the newest seller_save_product checks photos against settings.photo_base", () => {
  const last = migrations
    .filter(f => /function public\.seller_save_product/.test(read("supabase/migrations/" + f)))
    .pop();
  assert.equal(last, "20261223163000_photo_base_from_settings.sql");
  const sql = read("supabase/migrations/" + last);
  assert.match(sql, /photo_base/);
  assert.match(sql, /prefix := base \|\| 'sellers\/'/);
});

test("the wiz-test files are all-or-nothing", () => {
  for (const f of ["supabase/wiz-test/seed.sql", "supabase/wiz-test/fix-history.sql"]) {
    const sql = read(f).replace(/--.*$/gm, "");
    assert.match(sql, /^\s*begin;/m, f);
    assert.match(sql.trimEnd(), /commit;$/, f);
  }
  assert.match(read("supabase/tests/access_check.sql").trimEnd(), /rollback;$/);
});

test("fix-history.sql keeps the rows already there and checks each file really ran", () => {
  const sql = read("supabase/wiz-test/fix-history.sql").replace(/--.*$/gm, "");
  assert.doesNotMatch(sql, /\b(delete\s+from|truncate|drop\s+(table|schema|policy|function))\b/i);
  assert.match(sql, /on conflict \(version\) do nothing/);
  assert.match(sql, /schema_migrations_before_20261223/);
  // Every file has its own check (the third value), and a missing one stops everything.
  const rows = [...sql.matchAll(/\('(\d{14})', '[a-z0-9_]+', (.+)\)[,;]?\n/g)];
  assert.equal(rows.length, historyFixed.length);
  for (const r of rows) assert.ok(r[2].trim().length > 10, r[1]);
  assert.match(sql, /have not run on wiz-test, so nothing was changed/);
});

test("the seed gives roles only to the pasted UIDs, after checking each one", () => {
  const sql = read("supabase/wiz-test/seed.sql").replace(/--.*$/gm, "");
  assert.match(sql, /PASTE-THE-STAFF-USER-UID/);
  assert.match(sql, /u\.id = a\.uid::uuid and u\.email = a\.email/);
  assert.match(sql, /email_confirmed_at is null/);
  // No role is given by looking an account up by its email.
  const grants = sql.slice(sql.indexOf("insert into public.admins"));
  assert.doesNotMatch(grants, /where email =/);
});

test("the access check is for wiz-test only and tells permission denials from other errors", () => {
  const sql = read("supabase/tests/access_check.sql");
  assert.doesNotMatch(sql, /safe to run on the live/i);
  assert.match(sql, /when insufficient_privilege then/);
  assert.match(sql, /when others then return 'ERROR '/);
  assert.match(sql, /Access check FAILED/);
  // Every group of checks starts from the owner and sets only its own sign-in.
  const groups = sql.match(/reset role;\nselect pg_temp\.sign_in\(/g) || [];
  assert.equal(groups.length, 17);
});

test("the access check proves one seller can't reach another seller's things", () => {
  const sql = read("supabase/tests/access_check.sql");
  const part = sql.slice(sql.indexOf("-- 8. Two sellers"), sql.indexOf("-- 9. Fixes from issue #5"));
  assert.ok(part.length > 0, "the seller-to-seller section is missing");
  // Seller A first sees its own shop, item and order, so a blocked line means blocked and not broken.
  for (const own of ["sees its own shop", "sees its own item", "sees its own order"])
    assert.match(part, new RegExp(own));
  // Then every way into seller B's things is tried and must be blocked.
  for (const fn of [
    "seller_accounts",
    "seller_products()",
    "seller_save_product",
    "seller_set_active",
    "update public.products",
    "seller_orders()",
    "seller_mark_ready",
    "order_thread",
    "order_messages",
    "message_counts",
    "post_order_message",
    "seller-docs",
    "update public.sellers"
  ]) {
    assert.ok(part.includes(fn), `seller A is never tried against ${fn}`);
  }
  // B's order is paid first, so "mark ready" is refused because it is B's, not because it is unpaid.
  assert.match(part, /set deposit_paid = true/);
});

test("the security fixes (issue #5) close the three gaps and the access check proves it", () => {
  const mig = read("supabase/migrations/20261224180000_security_hardening.sql");
  // New functions start closed: Postgres's own "everyone" right and Supabase's anon/authenticated rights.
  assert.match(mig, /alter default privileges for role postgres revoke execute on functions from public;/);
  assert.match(mig, /in schema public revoke execute on functions from anon, authenticated;/);
  // Staff's Hide sticks, and the seller's Show refuses it.
  assert.match(mig, /add column if not exists staff_hidden/);
  assert.match(mig, /if coalesce\(p_active, false\) and v_hidden then/);
  // At most 5 orders per phone number per hour, and place_order stays open to visitors (no grant change).
  assert.match(mig, /interval '1 hour'/);
  assert.match(mig, />= 5 then/);
  assert.doesNotMatch(mig, /revoke[^;]*place_order/);

  const sql = read("supabase/tests/access_check.sql");
  const part = sql.slice(sql.indexOf("-- 9. Fixes from issue #5"), sql.indexOf("-- 10. The verdict."));
  assert.ok(part.length > 0, "the issue #5 section is missing");
  for (const line of [
    "hides its own item",
    "shows an item staff hid",
    "item staff hid is still hidden",
    "a 6th order from that phone",
    "visitors can run it",
    "visitors can still place an order"
  ])
    assert.ok(part.includes(line), `the access check has no line "${line}"`);
  // The refusals are matched word for word, so a different error can't pass as "blocked".
  assert.match(part, /'refused: WIZ staff hid this item/);
  assert.match(part, /'refused: You placed several orders in the last hour/);
});

test("the review fixes (issue #5, ChatGPT) make the limit and the Hide safe at the same moment, and guard payments", () => {
  const mig = read("supabase/migrations/20261224190000_security_review_fixes.sql");
  // Items hidden before the first fix count as hidden by staff (seller items only).
  assert.match(mig, /update public\.products p set staff_hidden = true/);
  assert.match(mig, /exists \(select 1 from public\.seller_accounts a where a\.seller_id = p\.seller_id\)/);
  // The seller's Show locks the item first; orders from one phone wait in line before they are counted.
  assert.match(mig, /for update of p;/);
  assert.ok(mig.indexOf("pg_advisory_xact_lock") < mig.indexOf(">= 5 then"), "the lock must come before the count");
  // Payment number: only the first one is kept, and Track shows the last 4 characters.
  assert.match(mig, /number already sent/);
  assert.match(mig, /right\(o\.pay_ref, 4\)/);
  // New codes have 8 characters, and the table still accepts the old 5-character ones.
  assert.match(mig, /unnest\(array\[0, 2, 4, 9, 11, 13, 16, 18\]\)/);
  // ...drawn from the server's secure random source, not the predictable random().
  assert.match(mig, /uuid_send\(gen_random_uuid\(\)\)/);
  assert.doesNotMatch(mig.replace(/--.*$/gm, ""), /\brandom\(\)/);
  assert.match(mig, /\^WIZ-\(\[A-Z0-9\]\{5\}\|\[A-Z0-9\]\{8\}\)\$/);

  const sql = read("supabase/tests/access_check.sql");
  assert.match(sql, /when 'order code' then result ~ '\^WIZ-\[A-Z0-9\]\{8\}\$'/);
  for (const line of [
    "replaces the payment number",
    "Track shows the payment number",
    "an old 5-character code still fits"
  ])
    assert.ok(sql.includes(line), `the access check has no line "${line}"`);
});

test("the concurrency check only runs on a disposable local copy, and checks it before every change", () => {
  const sh = read("supabase/tests/concurrency_check.sh");
  // Only a database on this computer, and inside the database: not hosted Supabase, and the test photo address.
  assert.match(sh, /\/\* \| localhost \| 127\.0\.0\.1\) ;;/);
  assert.match(sh, /rolname = 'supabase_admin'/);
  assert.match(sh, /photo_base from public\.settings/);
  // The database check runs before anything else, and again in the same transaction as every write and delete.
  assert.ok(sh.indexOf('"${PSQL[@]}" -c "$GUARD"') < sh.indexOf("\ncleanup\n"), "the check comes first");
  // Every transaction starts with the check: the set-up, the 8 orders, staff's Hide, the seller's Show, the clean-up.
  const txns = sh.split("begin;\n").slice(1);
  assert.equal(txns.length, 5);
  for (const t of txns)
    assert.ok(t.startsWith("$GUARD\n"), `a transaction doesn't start with the check: ${t.slice(0, 60)}`);
  // And the check raises (which stops that transaction) on a hosted database or a non-test photo address.
  assert.match(sh, /raise exception 'Refused: this is a hosted Supabase database/);
  assert.match(sh, /raise exception 'Refused: settings\.photo_base is not the test address/);
  assert.match(sh, /ON_ERROR_STOP=1/);
  // Orders are deleted by the made-up shop, never by a phone number.
  assert.doesNotMatch(sh, /delete from public\.orders where regexp_replace/);
  assert.ok(!sh.includes(LIVE_REF), "it must not name the live database");
  // It checks that the seller's Show was refused, not only that the item ended hidden.
  assert.match(sh, /grep -q "WIZ staff hid this item"/);
  assert.match(sh, /\[ "\$SELLER" = refused \]/);
  assert.match(sh, /expected 5 saved, 3 refused/);
});
