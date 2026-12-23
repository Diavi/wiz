// WIZ Market settings. Change these here; no other file needs editing for day-to-day settings.

// Which database the site uses is decided in src/lib/db-target.js:
// - the website always uses the LIVE database;
// - on your computer (npm run dev) it uses the TEST database from .env.development.local, and refuses to use
//   the live one unless you add VITE_ALLOW_LIVE_DB=yes on purpose. See .env.example and docs/test-database.md.
// Never put a secret key (service_role) anywhere in this folder: everything here ends up on the website.
import {pickDatabase} from "./lib/db-target.js";

const env = import.meta.env;
const db = pickDatabase({
  production: !!env.PROD,
  url: env.VITE_SUPABASE_URL,
  key: env.VITE_SUPABASE_KEY,
  allowLive: env.VITE_ALLOW_LIVE_DB
});
// A second lock behind the one in vite.config.js: never connect anywhere when the choice isn't safe.
if (db.error) throw new Error(db.error);

export const SUPABASE_URL = db.url;
export const SUPABASE_KEY = db.key;

// True when the copy on your computer is talking to the live database (only with VITE_ALLOW_LIVE_DB=yes).
// The pages then show a red warning bar, so a test order is never placed by mistake.
export const DEV_ON_LIVE_DB = !!env.DEV && db.isLive;

// The Telegram name buyers can write to (without the @).
export const TELEGRAM = "WIZ_MARKET";

// Days from the shipment leaving Bangkok to the item being ready in Addis, shortest and longest, like [7, 10].
// An empty list [] hides the line.
export const DELIVERY_DAYS = [];

// Real delivered orders shown on Home. Put each photo in public/proof/, then add a line like:
// {img: "proof/naol-bag.jpg", en: "Naol, Addis: backpack", am: "ናኦል፣ አዲስ አበባ፦ ቦርሳ"},
// Only add a buyer's name or words when they said yes. While the list is empty, the section is hidden.
export const PROOF = [];
