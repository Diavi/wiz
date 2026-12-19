// WIZ Market settings. Change these here; no other file needs editing for day-to-day settings.

// The Supabase project (Supabase > Project Settings > API).
// The publishable key is made to be public: what it may do is limited by the database's own rules.
// Never put a secret key (service_role) here, because everything in this folder ends up on the website.
export const SUPABASE_URL = "https://bbkzuzbkrxpvgunhigao.supabase.co";
export const SUPABASE_KEY = "sb_publishable_rZyefYX805FA4r5Ck23CnA_gbUfKN1v";

// The Telegram name buyers can write to (without the @).
export const TELEGRAM = "WIZ_MARKET";

// Days from the shipment leaving Bangkok to the item being ready in Addis, shortest and longest, like [7, 10].
// An empty list [] hides the line.
export const DELIVERY_DAYS = [];

// Real delivered orders shown on Home. Put each photo in public/proof/, then add a line like:
// {img: "proof/naol-bag.jpg", en: "Naol, Addis: backpack", am: "ናኦል፣ አዲስ አበባ፦ ቦርሳ"},
// Only add a buyer's name or words when they said yes. While the list is empty, the section is hidden.
export const PROOF = [];
