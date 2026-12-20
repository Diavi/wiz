import {state} from "./state.js";
import {api} from "../api/index.js";
import {$} from "../lib/dom.js";
import {drawAcc, drawOrders, startAcc} from "./account.js";
import {calc, renderItems} from "./bag.js";
import {loadRatings} from "./catalog.js";
import {renderInfo} from "./home.js";
import {t} from "./lang.js";
import {drawReviews, loadReviews} from "./reviews.js";
import {route} from "./router.js";
import {renderMine, showTrack} from "./track.js";
// These two only set things up when the page opens (the phone-app card, and the top bar while scrolling).
import "./install.js";
import "./layout.js";
import "../lib/dev-warning.js";

function applyLang() {
  document.documentElement.lang = state.lang === "am" ? "am" : "en";
  document.querySelectorAll("[data-t]").forEach(e => {
    e.textContent = t(e.dataset.t);
  });
  document.querySelectorAll("[data-tp]").forEach(e => {
    e.placeholder = t(e.dataset.tp);
  });
  document.querySelectorAll("[data-ta]").forEach(e => {
    e.setAttribute("aria-label", t(e.dataset.ta));
  });
  document.querySelectorAll("#lang [data-l]").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === state.lang));
  renderItems();
  renderInfo();
  calc();
  if (state.lastTrack !== null) showTrack(state.lastTrack);
  drawReviews();
  drawAcc();
  drawOrders();
}
$("#lang").addEventListener("click", e => {
  const b = e.target.closest("[data-l]");
  if (!b || b.dataset.l === state.lang) return;
  state.lang = b.dataset.l;
  try {
    localStorage.setItem("wiz-lang", state.lang);
  } catch (e) {}
  document.querySelectorAll("p.err").forEach(p => {
    p.textContent = "";
  }); // old messages were in the other language
  applyLang();
});

(async () => {
  const loading = api.loadProducts(); // starts now, while the settings load
  try {
    state.settings = await api.settings();
  } catch (e) {
    console.error(e);
  }
  if (!state.settings || !state.settings.markets) {
    $("#ferr").textContent = t("fail");
    state.settings = {
      service: 700,
      fee_s: 0,
      fee_m: 800,
      fee_l: 2300,
      bulk: [],
      partners: [],
      markets: [
        {
          id: "th",
          name: "Thailand",
          am: "ታይላንድ",
          cur: "THB",
          mult: 7.75,
          delivery: 500,
          open: true,
          shops: ["Lazada", "Shopee", "Shein", "Temu"]
        }
      ]
    };
  }
  await loading;
  state.bag = [];
  applyLang();
  renderMine();
  route();
  loadReviews();
  loadRatings();
  startAcc();
})();

// A product photo that fails to load (the shop removed it, or a weak connection) gets a plain WIZ square instead.
document.addEventListener(
  "error",
  e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.failed || !img.closest(".pim, .itim, .citem, .pk, .itmore"))
      return;
    img.dataset.failed = "1"; // only once, so a missing icon can't start a loop
    img.classList.add("noimg");
    img.src = "icon.svg";
  },
  true
);
