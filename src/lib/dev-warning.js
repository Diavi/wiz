// On every copy that isn't the live website: a yellow bar at the top of every page saying it uses the TEST
// database, so nobody types real names or phone numbers into it. The live website never shows it.
import {DB_TARGET} from "../config.js";

if (DB_TARGET !== "live") {
  const bar = document.createElement("div");
  bar.className = "wiz-test-bar";
  bar.textContent = "TEST copy (wiz-test database). Use made-up names and numbers only.";
  bar.setAttribute("role", "status");
  bar.style.cssText =
    "position:sticky;top:0;z-index:9999;background:#ffd54f;color:#1a1a1a;font:600 13px/1.4 Inter,sans-serif;padding:8px 12px;text-align:center";
  document.body.prepend(bar);
}
