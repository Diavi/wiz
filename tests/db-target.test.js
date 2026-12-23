// Checks the rules in src/lib/db-target.js that keep your computer off the live database. Run: npm test
import {test} from "node:test";
import assert from "node:assert/strict";
import {pickDatabase, LIVE_URL, LIVE_KEY, TEST_REF} from "../src/lib/db-target.js";

const TEST_URL = `https://${TEST_REF}.supabase.co`;

test("website: always the live database, whatever an .env file says", () => {
  const db = pickDatabase({production: true, url: TEST_URL, key: "sb_publishable_test"});
  assert.deepEqual(db, {url: LIVE_URL, key: LIVE_KEY, isLive: true, error: ""});
});

test("your computer: with no test database set, it refuses instead of using live", () => {
  const db = pickDatabase({production: false});
  assert.equal(db.url, "");
  assert.match(db.error, /No test database/);
});

test("your computer: the test database is used when it is set", () => {
  const db = pickDatabase({production: false, url: TEST_URL, key: "sb_publishable_test"});
  assert.deepEqual(db, {url: TEST_URL, key: "sb_publishable_test", isLive: false, error: ""});
});

test("your computer: pointing VITE_SUPABASE_URL at live is refused", () => {
  const db = pickDatabase({production: false, url: LIVE_URL, key: LIVE_KEY});
  assert.equal(db.url, "");
  assert.match(db.error, /LIVE/);
});

test("your computer: live only with VITE_ALLOW_LIVE_DB=yes, and then it is marked as live", () => {
  assert.equal(pickDatabase({production: false, allowLive: "yes"}).isLive, true);
  assert.equal(pickDatabase({production: false, url: LIVE_URL, allowLive: "YES"}).isLive, true);
  assert.ok(pickDatabase({production: false, allowLive: "true"}).error, "only the word yes counts");
});

test("your computer: a test address with no key is refused", () => {
  assert.match(pickDatabase({production: false, url: TEST_URL}).error, /KEY is empty/);
});
