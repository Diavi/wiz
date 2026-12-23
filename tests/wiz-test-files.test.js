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

test("fix-history.sql lists every migration file, in order, with its exact name", () => {
  const listed = [...read("supabase/wiz-test/fix-history.sql").matchAll(/\('(\d{14})', '([a-z0-9_]+)'\)/g)].map(
    m => `${m[1]}_${m[2]}.sql`
  );
  assert.deepEqual(listed, migrations);
});

test("the wiz-test files refuse to run unless the database is wiz-test", () => {
  for (const f of ["supabase/wiz-test/seed.sql", "supabase/wiz-test/fix-history.sql"]) {
    const sql = read(f);
    assert.ok(sql.includes(`https://${TEST_REF}.supabase.co/storage/v1/object/public/photos/`), f);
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
