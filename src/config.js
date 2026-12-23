// WIZ Market settings. Change these here; no other file needs editing for day-to-day settings.

// Which database the site uses is decided while it is built (tools/db-target.js), never here:
// - the website on diavi.github.io uses the LIVE database;
// - every copy on a computer (npm run dev, build, preview) uses the TEST database, wiz-test. No setting changes that.
// Never put a secret key (service_role) anywhere in this folder: everything here ends up on the website.
import {useDatabase} from "./lib/db-guard.js";

const db = useDatabase(typeof __WIZ_DB__ === "object" ? __WIZ_DB__ : null, location.hostname);

export const SUPABASE_URL = db.url;
export const SUPABASE_KEY = db.key;
// "live" on the website, "test" everywhere else. Test copies show a yellow bar (src/lib/dev-warning.js).
export const DB_TARGET = db.target;

// The Telegram name buyers can write to (without the @).
export const TELEGRAM = "WIZ_MARKET";

// Days from the shipment leaving Bangkok to the item being ready in Addis, shortest and longest, like [7, 10].
// An empty list [] hides the line.
export const DELIVERY_DAYS = [];

// Real delivered orders shown on Home. Put each photo in public/proof/, then add a line like:
// {img: "proof/naol-bag.jpg", en: "Naol, Addis: backpack", am: "ናኦል፣ አዲስ አበባ፦ ቦርሳ"},
// Only add a buyer's name or words when they said yes. While the list is empty, the section is hidden.
export const PROOF = [];
