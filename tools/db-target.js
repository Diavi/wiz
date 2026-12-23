// Decides, while the site is being built, which Supabase database it will talk to.
// This file runs in Node (vite.config.js, the checks and the tests), never in the browser.
// It is the only file in the code that names the live database.
//
// The rules:
// - Only GitHub's deploy workflow, building main for diavi.github.io, makes a LIVE build.
// - Everything else (npm run dev, npm run build and npm run preview on a computer, the checks on pull requests)
//   makes a TEST build that talks to wiz-test, or to a Supabase stack running on the same computer.
// - There is no switch to use the live database from a computer. Anything that looks like one stops the build.

// The live database: real buyers, sellers and orders.
export const LIVE_REF = "bbkzuzbkrxpvgunhigao";
export const LIVE_URL = `https://${LIVE_REF}.supabase.co`;
export const LIVE_KEY = "sb_publishable_rZyefYX805FA4r5Ck23CnA_gbUfKN1v";
// The only web addresses where a live build may run. Add the new address here when the shop moves hosting.
export const LIVE_HOSTS = ["diavi.github.io"];

// The test database (Supabase project "wiz-test"). Safe to break; made-up data only.
// Publishable keys are meant to be public: the database's own rules decide what they may do.
export const TEST_REF = "fjopinlzsdsvwwyapqsk";
export const TEST_URL = `https://${TEST_REF}.supabase.co`;
export const TEST_KEY = "sb_publishable_7GrV2Mg_eOxDzo8c2f7sYQ_Ocpkkg_Q";
// A Supabase stack on your own computer (supabase start), if you ever use one.
export const LOCAL_URLS = ["http://127.0.0.1:54321", "http://localhost:54321"];

// The only place a live build may come from: GitHub's deploy workflow on main (see .github/workflows/deploy.yml).
const DEPLOY = {GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "Diavi/wiz", GITHUB_REF: "refs/heads/main"};
const DEPLOY_EVENTS = ["push", "workflow_dispatch"];

/**
 * True only when GitHub's deploy workflow is building main for the live site.
 * Asking for a live build anywhere else stops with an error, so a wrong build never reaches buyers.
 * @param {"build"|"serve"} command what Vite is doing
 * @param {Record<string, string|undefined>} env the computer's environment (process.env)
 */
export function isLiveBuild(command, env) {
  const asked = (env.WIZ_DEPLOY_TARGET ?? "").trim();
  if (!asked) return false;
  if (asked !== "live") throw new Error(`WIZ_DEPLOY_TARGET may only be "live" (or not set), not "${asked}".`);
  const fromDeploy =
    command === "build" &&
    Object.entries(DEPLOY).every(([k, v]) => env[k] === v) &&
    DEPLOY_EVENTS.includes(env.GITHUB_EVENT_NAME ?? "");
  if (!fromDeploy)
    throw new Error("WIZ_DEPLOY_TARGET=live is only for GitHub's deploy workflow building main. Remove it.");
  return true;
}

/**
 * Picks the database for a build.
 * @param {object} o
 * @param {boolean} o.live true only when isLiveBuild() said so
 * @param {Record<string, string|undefined>} [o.env] the VITE_ settings (from .env files and the environment)
 * @returns {{target: "live"|"test", url: string, key: string, liveHosts: string[]}}
 */
export function pickDatabase({live, env = {}}) {
  if (live) return {target: "live", url: LIVE_URL, key: LIVE_KEY, liveHosts: LIVE_HOSTS};

  // The old switch for using live from a computer is gone; a leftover setting stops the build, so nobody
  // thinks it still works.
  if ((env.VITE_ALLOW_LIVE_DB ?? "") !== "")
    throw new Error("VITE_ALLOW_LIVE_DB is no longer allowed: a computer can't use the live database. Remove it.");

  const rawUrl = (env.VITE_SUPABASE_URL ?? "").trim();
  const rawKey = (env.VITE_SUPABASE_KEY ?? "").trim();
  const url = rawUrl.toLowerCase().replace(/\/+$/, "") || TEST_URL;

  // The live project named anywhere, in any spelling, stops the build.
  if ((rawUrl + " " + rawKey).toLowerCase().includes(LIVE_REF) || rawKey === LIVE_KEY)
    throw new Error("These settings point at the LIVE database. A computer may only use wiz-test. " + HOW);
  if (url !== TEST_URL && !LOCAL_URLS.includes(url))
    throw new Error(`VITE_SUPABASE_URL must be wiz-test (${TEST_URL}) or a local Supabase stack. ` + HOW);

  const key = rawKey || (url === TEST_URL ? TEST_KEY : "");
  checkKey(key);
  return {target: "test", url, key, liveHosts: []};
}

// Only publishable keys, or old-style "anon" keys that don't belong to the live project.
function checkKey(key) {
  if (!key) throw new Error("VITE_SUPABASE_KEY is empty. " + HOW);
  if (/^sb_secret_/i.test(key)) throw new Error("VITE_SUPABASE_KEY is a SECRET key. Never use one in the site. " + HOW);
  if (key.startsWith("sb_publishable_")) return;
  const jwt = key.match(/^eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+$/);
  let claims = null;
  try {
    claims = jwt && JSON.parse(Buffer.from(jwt[1], "base64url").toString("utf8"));
  } catch {
    // not readable: refused below
  }
  if (!claims) throw new Error("VITE_SUPABASE_KEY isn't a Supabase publishable key. " + HOW);
  if (claims.ref === LIVE_REF) throw new Error("VITE_SUPABASE_KEY belongs to the LIVE database. " + HOW);
  if (claims.role !== "anon")
    throw new Error(`VITE_SUPABASE_KEY has the "${claims.role}" role; only anon keys. ` + HOW);
}

const HOW = "See docs/test-database.md.";
