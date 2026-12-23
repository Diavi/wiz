// Checks the rules in tools/db-target.js and src/lib/db-guard.js that keep every copy on a computer
// off the live database. Each test is one way it could go wrong. Run: npm test
import {test} from "node:test";
import assert from "node:assert/strict";
import {
  isLiveBuild,
  pickDatabase,
  LIVE_REF,
  LIVE_URL,
  LIVE_KEY,
  LIVE_HOSTS,
  TEST_URL,
  TEST_KEY
} from "../tools/db-target.js";
import {useDatabase} from "../src/lib/db-guard.js";

// The environment GitHub's deploy workflow has when it builds main.
const DEPLOY = {
  WIZ_DEPLOY_TARGET: "live",
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "Diavi/wiz",
  GITHUB_REF: "refs/heads/main",
  GITHUB_EVENT_NAME: "push"
};
const jwt = claims =>
  ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify(claims)).toString("base64url"), "c2ln"].join(".");
const test_ = (env, live = false) => pickDatabase({live, env});

// --- Which builds are live ---

test("live build: only GitHub's deploy workflow building main", () => {
  assert.equal(isLiveBuild("build", DEPLOY), true);
  assert.equal(isLiveBuild("build", {...DEPLOY, GITHUB_EVENT_NAME: "workflow_dispatch"}), true);
});

test("live build: nothing asked, nothing live (npm run build on a computer, pull request checks)", () => {
  assert.equal(isLiveBuild("build", {}), false);
  assert.equal(isLiveBuild("build", {GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main"}), false);
  assert.equal(isLiveBuild("serve", {WIZ_DEPLOY_TARGET: "  "}), false);
});

test("live build: asking for live anywhere else stops the build", () => {
  const refused = env => assert.throws(() => isLiveBuild("build", env), /only for GitHub's deploy workflow/);
  refused({WIZ_DEPLOY_TARGET: "live"}); // a computer
  refused({...DEPLOY, GITHUB_REF: "refs/heads/codex/12-bag"}); // another branch
  refused({...DEPLOY, GITHUB_EVENT_NAME: "pull_request"}); // a pull request
  refused({...DEPLOY, GITHUB_REPOSITORY: "someone/wiz"}); // a copy of the repository
  refused({...DEPLOY, GITHUB_ACTIONS: undefined}); // not on GitHub
  assert.throws(() => isLiveBuild("serve", DEPLOY), /only for GitHub's deploy workflow/); // npm run dev
});

test("live build: only the exact word live", () => {
  assert.throws(() => isLiveBuild("build", {...DEPLOY, WIZ_DEPLOY_TARGET: "production"}), /may only be "live"/);
  assert.throws(() => isLiveBuild("build", {...DEPLOY, WIZ_DEPLOY_TARGET: "LIVE"}), /may only be "live"/);
});

test("live build: always the live database, whatever the .env files say", () => {
  const db = test_({VITE_SUPABASE_URL: TEST_URL, VITE_SUPABASE_KEY: TEST_KEY}, true);
  assert.deepEqual(db, {target: "live", url: LIVE_URL, key: LIVE_KEY, liveHosts: LIVE_HOSTS});
});

// --- Test builds: npm run dev, npm run build, npm run preview, pull request checks ---

test("test build: with no settings at all, wiz-test", () => {
  assert.deepEqual(test_({}), {target: "test", url: TEST_URL, key: TEST_KEY, liveHosts: []});
});

test("test build: wiz-test's address written in other ways still means wiz-test", () => {
  for (const u of [TEST_URL + "/", "  " + TEST_URL + "  ", TEST_URL.toUpperCase(), TEST_URL + "///"])
    assert.equal(test_({VITE_SUPABASE_URL: u}).url, TEST_URL, u);
});

test("test build: a Supabase stack on the same computer is allowed", () => {
  const db = test_({VITE_SUPABASE_URL: "http://127.0.0.1:54321", VITE_SUPABASE_KEY: "sb_publishable_local"});
  assert.equal(db.target, "test");
});

test("test build: the live address is refused, however it is written", () => {
  const variants = [
    LIVE_URL,
    LIVE_URL + "/",
    " " + LIVE_URL + " ",
    LIVE_URL.toUpperCase(),
    `${LIVE_REF}.supabase.co`,
    `http://${LIVE_REF}.supabase.co`,
    `https://${LIVE_REF}.supabase.co/rest/v1`,
    `https://proxy.example.com/${LIVE_REF}`
  ];
  for (const u of variants) assert.throws(() => test_({VITE_SUPABASE_URL: u, VITE_SUPABASE_KEY: TEST_KEY}), /LIVE/, u);
});

test("test build: any other Supabase project is refused", () => {
  assert.throws(
    () => test_({VITE_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", VITE_SUPABASE_KEY: "sb_publishable_x"}),
    /must be wiz-test/
  );
});

test("test build: the live key is refused, even with wiz-test's address", () => {
  assert.throws(() => test_({VITE_SUPABASE_URL: TEST_URL, VITE_SUPABASE_KEY: LIVE_KEY}), /LIVE/);
  assert.throws(() => test_({VITE_SUPABASE_KEY: " " + LIVE_KEY + " "}), /LIVE/);
  assert.throws(() => test_({VITE_SUPABASE_KEY: jwt({ref: LIVE_REF, role: "anon"})}), /LIVE/);
});

test("test build: secret keys are refused", () => {
  // Made up here, so the safety check doesn't find a "secret key" in this file.
  assert.throws(() => test_({VITE_SUPABASE_KEY: "sb_" + "secret_abcdefghijkl"}), /SECRET/);
  assert.throws(() => test_({VITE_SUPABASE_KEY: jwt({ref: "fjopinlzsdsvwwyapqsk", role: "service_role"})}), /role/);
  assert.throws(() => test_({VITE_SUPABASE_KEY: "not-a-key"}), /isn't a Supabase publishable key/);
});

test("test build: a local stack needs its own key", () => {
  assert.throws(() => test_({VITE_SUPABASE_URL: "http://localhost:54321"}), /KEY is empty/);
});

test("test build: the old VITE_ALLOW_LIVE_DB switch stops the build instead of using live", () => {
  for (const v of ["yes", "YES", "true", "1", "no"])
    assert.throws(() => test_({VITE_ALLOW_LIVE_DB: v}), /no longer allowed/, v);
});

// --- The browser's own lock ---

test("browser: a live build only runs on the live website", () => {
  const live = test_({}, true);
  assert.equal(useDatabase(live, "diavi.github.io"), live);
  for (const host of ["localhost", "127.0.0.1", "192.168.1.20", "diavi.github.io.evil.com", ""])
    assert.throws(() => useDatabase(live, host), /only runs at/, host);
});

test("browser: a test build runs anywhere", () => {
  const db = test_({});
  assert.equal(useDatabase(db, "localhost"), db);
  assert.equal(useDatabase(db, "diavi.github.io"), db);
});

test("browser: no database, or a broken one, stops the page", () => {
  assert.throws(() => useDatabase(null, "localhost"), /no database/);
  assert.throws(() => useDatabase({target: "test", url: "", key: ""}, "localhost"), /no database/);
  assert.throws(() => useDatabase({target: "staging", url: "x", key: "y", liveHosts: []}, "localhost"), /unknown/);
});
