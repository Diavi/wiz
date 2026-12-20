// On your own computer only (npm run dev): a red bar at the top of every page when the site is using
// the LIVE database, so nobody places a "test" order that is really a live one. The website never shows it.
import {DEV_ON_LIVE_DB} from "../config.js";

if (DEV_ON_LIVE_DB) {
  const bar = document.createElement("div");
  bar.textContent = "Your computer is using the LIVE database. Orders, sign-ups and changes here are real.";
  bar.setAttribute("role", "alert");
  bar.style.cssText =
    "position:sticky;top:0;z-index:9999;background:#c62828;color:#fff;font:600 13px/1.4 Inter,sans-serif;padding:8px 12px;text-align:center";
  document.body.prepend(bar);
}
