// Decides which Supabase database the site talks to. This is the only file that names the live database.
//
// - The website (npm run build, then GitHub Pages) always uses the LIVE database.
// - Your computer (npm run dev) uses the TEST database from .env.development.local.
//   It refuses to start on the live database unless you say so on purpose (VITE_ALLOW_LIVE_DB=yes).
//
// This file has no browser or Node code in it, so vite.config.js (Node), src/config.js (browser)
// and the tests can all use the same rules.

// The live database: real buyers, sellers and orders.
export const LIVE_REF = "bbkzuzbkrxpvgunhigao";
export const LIVE_URL = `https://${LIVE_REF}.supabase.co`;
// Supabase's publishable key. It is meant to be public: the database's own rules decide what it may do.
export const LIVE_KEY = "sb_publishable_rZyefYX805FA4r5Ck23CnA_gbUfKN1v";

// The test database (Supabase project "wiz-test"). Safe to break.
export const TEST_REF = "fjopinlzsdsvwwyapqsk";

/**
 * Picks the database.
 * @param {object} o
 * @param {boolean} o.production true for the built website, false on your computer
 * @param {string} [o.url] VITE_SUPABASE_URL from .env.development.local
 * @param {string} [o.key] VITE_SUPABASE_KEY from .env.development.local
 * @param {string} [o.allowLive] VITE_ALLOW_LIVE_DB, "yes" to use the live database on your computer on purpose
 * @returns {{url: string, key: string, isLive: boolean, error: string}} error is "" when it is safe to go on
 */
export function pickDatabase({production, url = "", key = "", allowLive = ""}) {
  // The website ignores any .env file: it must never point real buyers at the test database by accident.
  if (production) return {url: LIVE_URL, key: LIVE_KEY, isLive: true, error: ""};

  url = url.trim();
  key = key.trim();
  const liveOnPurpose = allowLive.trim().toLowerCase() === "yes";

  if (!url) {
    if (liveOnPurpose) return {url: LIVE_URL, key: LIVE_KEY, isLive: true, error: ""};
    return {url: "", key: "", isLive: false, error: NO_TEST_DB};
  }
  if (url.includes(LIVE_REF)) {
    if (liveOnPurpose) return {url, key: key || LIVE_KEY, isLive: true, error: ""};
    return {url: "", key: "", isLive: false, error: LIVE_BLOCKED};
  }
  if (!key) return {url: "", key: "", isLive: false, error: NO_KEY};
  return {url, key, isLive: false, error: ""};
}

const HOW = "See .env.example and docs/test-database.md.";
const NO_TEST_DB =
  "No test database is set. Copy .env.example to .env.development.local (it already points at wiz-test) " +
  "and fill in VITE_SUPABASE_KEY. " +
  HOW;
const LIVE_BLOCKED =
  "VITE_SUPABASE_URL points at the LIVE database, so npm run dev stopped. Use the wiz-test project instead. " +
  "Only if you really mean to use live data, add VITE_ALLOW_LIVE_DB=yes. " +
  HOW;
const NO_KEY = "VITE_SUPABASE_URL is set but VITE_SUPABASE_KEY is empty. " + HOW;
