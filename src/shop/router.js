import {state} from "./state.js";
import {$} from "../lib/dom.js";
import {calc} from "./bag.js";
import {renderCat} from "./catalog.js";
import {renderItem} from "./item.js";
import {track} from "./track.js";
import {bulk, renderBulk} from "./wholesale.js";

// The screens. The part of the address after # says which screen shows:
// #shop (the store, also #products), #wholesale, #estimate (the bag and checkout), #track, #account,
// or an order code like #WIZ-AB23CD45 (opens Track with that order).
const VIEWS = {
  item: "v-item",
  shop: "v-shop",
  products: "v-shop",
  wholesale: "v-bulk",
  estimate: "v-est",
  track: "v-track",
  account: "v-acc"
};
const TABS = {
  item: "shop",
  shop: "shop",
  products: "shop",
  wholesale: "ws",
  estimate: "shop",
  track: "track",
  account: "acc"
};

const go = v => {
  if (location.hash === "#" + v) route();
  else location.hash = "#" + v;
};
function route() {
  let h = decodeURIComponent(location.hash.slice(1));
  const q = new URLSearchParams(location.search).get("track");
  if (/(^|&)(access_token|error_code|error)=/.test(h)) h = "account"; // an email link from sign-up or "forgot password"
  if (h === "link") h = "shop"; // the old "By link" screen is gone; old links open the shop
  let v = "shop",
    code = "",
    spot = null;
  const sm = /^store\/([a-z0-9-]+)$/.exec(h);
  const was = state.store;
  state.store = sm ? sm[1] : "";
  if (sm && state.store !== was) {
    state.cat = "all";
    state.brand = "";
    state.query = "";
    $("#q").value = "";
    state.storeTab = "p";
  }
  if (state.store !== was) renderCat();
  const im = /^item\/([0-9]+)(#rv)?$/.exec(h);
  if (im) {
    v = "item";
    if (!/^item\//.test(state.lastHash)) state.itemFrom = state.lastHash;
    state.itemId = im[1];
    if (im[2]) spot = "rv";
  } else if (h === "item") v = "shop";
  else if (VIEWS[h]) v = h;
  else if (sm) v = "shop";
  else if (/^WIZ-/i.test(h)) {
    v = "track";
    code = h;
  } else if (!h && q) {
    v = "track";
    code = q;
  } else if (h) {
    // a link to a part of a screen, like #shops: open that screen and scroll to it
    const el = document.getElementById(h),
      box = el && el.closest("main.view");
    if (box) {
      spot = el;
      v = Object.keys(VIEWS).find(k => VIEWS[k] === box.id) || "shop";
    }
  }
  if (v === "products") {
    v = "shop";
    spot = spot || $("#products");
  }
  state.view = v;
  state.lastHash = h;
  if (v === "item") {
    renderItem();
    if (spot === "rv") spot = $("#rv");
  }
  const show = VIEWS[v];
  Object.values(VIEWS).forEach(id => $("#" + id).classList.toggle("hide", id !== show));
  document.querySelectorAll("nav.tabs a").forEach(a => {
    if (a.dataset.v === TABS[v]) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  calc();
  if (v === "wholesale") {
    if (bulk.length) {
      $("#wdone").classList.add("hide");
      $("#wf").classList.remove("hide");
    }
    renderBulk();
  }
  if (spot) spot.scrollIntoView();
  else scrollTo(0, 0);
  if (code) track(code);
}
addEventListener("hashchange", route);

export {go, route};
