// Checks vite.config.js end to end: what each Vite command builds, given the computer's settings.
// It runs the config with pretend settings; it doesn't start a server or build anything. Run: npm test
import {test, afterEach} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import config from "../vite.config.js";
import {LIVE_URL, TEST_URL, TEST_KEY} from "../tools/db-target.js";

const KEYS = [
  "WIZ_DEPLOY_TARGET",
  "GITHUB_ACTIONS",
  "GITHUB_REPOSITORY",
  "GITHUB_REF",
  "GITHUB_EVENT_NAME",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_KEY",
  "VITE_ALLOW_LIVE_DB"
];
const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
const run = (env, command = "serve", mode = "development") => {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  return JSON.parse(config({command, mode}).define.__WIZ_DB__);
};

test("npm run dev: wiz-test by default", () => {
  assert.equal(run({}).url, TEST_URL);
});

test("npm run dev: settings that point at live stop it", () => {
  assert.throws(() => run({VITE_SUPABASE_URL: LIVE_URL}), /LIVE/);
  assert.throws(() => run({VITE_ALLOW_LIVE_DB: "yes"}), /no longer allowed/);
  assert.throws(() => run({VITE_ALLOW_LIVE_DB: "yes", VITE_SUPABASE_URL: LIVE_URL}), /no longer allowed/);
});

test("npm run dev: a leftover deploy setting stops it", () => {
  assert.throws(() => run({WIZ_DEPLOY_TARGET: "live"}), /only for GitHub's deploy workflow/);
});

test("npm run build on a computer, in any mode: the test database", () => {
  for (const mode of ["production", "development", "staging"]) {
    const db = run({}, "build", mode);
    assert.deepEqual([db.target, db.url, db.key], ["test", TEST_URL, TEST_KEY], mode);
  }
});

test("npm run build pretending to be the deploy workflow on another branch: stops", () => {
  const env = {
    WIZ_DEPLOY_TARGET: "live",
    GITHUB_ACTIONS: "true",
    GITHUB_REPOSITORY: "Diavi/wiz",
    GITHUB_REF: "refs/heads/claude/1-agent-workflow",
    GITHUB_EVENT_NAME: "push"
  };
  assert.throws(() => run(env, "build", "production"), /only for GitHub's deploy workflow/);
});

test("the deploy workflow on main: the live database", () => {
  const env = {
    WIZ_DEPLOY_TARGET: "live",
    GITHUB_ACTIONS: "true",
    GITHUB_REPOSITORY: "Diavi/wiz",
    GITHUB_REF: "refs/heads/main",
    GITHUB_EVENT_NAME: "push",
    VITE_SUPABASE_URL: TEST_URL // ignored: the website is always live
  };
  assert.equal(run(env, "build", "production").url, LIVE_URL);
});

test("deploy.yml asks for the live build, and checks.yml never does", () => {
  const deploy = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.match(deploy, /- run: npm run build\n\s+env:\n\s+WIZ_DEPLOY_TARGET: live/);
  assert.equal(deploy.match(/WIZ_DEPLOY_TARGET/g).length, 1, "only the build step");
  const checks = readFileSync(new URL("../.github/workflows/checks.yml", import.meta.url), "utf8");
  assert.doesNotMatch(checks, /WIZ_DEPLOY_TARGET/);
  assert.match(checks, /npm run check:build/);
});
