// WIZ Market settings. Change these here; no other file needs editing for day-to-day settings.

// The Supabase project (Supabase > Project Settings > API).
// The publishable key is made to be public: what it may do is limited by the database's own rules.
// Never put a secret key (service_role) here, because everything in this folder ends up on the website.
//
// The live database. The website on GitHub Pages always uses it.
const LIVE_URL = "https://bbkzuzbkrxpvgunhigao.supabase.co";
const LIVE_KEY = "sb_publishable_rZyefYX805FA4r5Ck23CnA_gbUfKN1v";

// On your computer (npm run dev), a file called .env.development.local can point the site at a TEST database
// instead, so trying things out never touches real orders. See .env.example and docs/test-database.md.
const env = import.meta.env;
export const SUPABASE_URL = env.VITE_SUPABASE_URL || LIVE_URL;
export const SUPABASE_KEY = env.VITE_SUPABASE_KEY || LIVE_KEY;

// True when the copy on your computer is talking to the live database (no test database set up).
// The pages then show a red warning bar, so a test order is never placed by mistake.
export const DEV_ON_LIVE_DB = !!env.DEV && SUPABASE_URL === LIVE_URL;

// The Telegram name buyers can write to (without the @).
export const TELEGRAM = "WIZ_MARKET";

// Days from the shipment leaving Bangkok to the item being ready in Addis, shortest and longest, like [7, 10].
// An empty list [] hides the line.
export const DELIVERY_DAYS = [];

// Real delivered orders shown on Home. Put each photo in public/proof/, then add a line like:
// {img: "proof/naol-bag.jpg", en: "Naol, Addis: backpack", am: "ናኦል፣ አዲስ አበባ፦ ቦርሳ"},
// Only add a buyer's name or words when they said yes. While the list is empty, the section is hidden.
export const PROOF = [];
