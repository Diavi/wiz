import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {RT, badge, renderCat} from "./catalog.js";
import {L, t} from "./lang.js";
import {starLine} from "./reviews.js";

// THE STORE PROFILE (#store/nike), like a shop page on Shopee: who the store is, its numbers,
// then two tabs: its products and what WIZ buyers said about them.
// Official brand stores are run by WIZ, and the page says so. WIZ Market's own picks are store "wiz".
let storeRv = [],
  storeRvFor = "";
const initials = s =>
  String(s || "")
    .replace(/official store/i, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0] || "")
    .join("")
    .toUpperCase() || "W";
const kfmt = n => (n >= 1000 ? Math.floor(n / 100) / 10 + "k" : String(n));
function storeStats(cat) {
  let sw = 0,
    ss = 0,
    wn = 0,
    ws = 0;
  cat.forEach(p => {
    const n = +p.reviews || 0,
      r = +p.rating || 0;
    if (r) {
      const w = n || 1;
      sw += w;
      ss += r * w;
    }
    const q = RT[p.id];
    if (q && +q.n) {
      wn += +q.n;
      ws += +q.avg * +q.n;
    }
  });
  return {
    items: cat.length,
    shop: sw ? (ss / sw).toFixed(1) : "",
    shopN: cat.reduce((s, p) => s + (+p.reviews || 0), 0),
    wiz: wn ? (ws / wn).toFixed(1) : "",
    wizN: wn
  };
}
function storeCard(p, cat, small) {
  const off = p.storeKind === "official",
    own = p.storeKind === "shop",
    st = storeStats(cat),
    shop = p.shop || "Shopee";
  const name = off ? t("brandOff")(p.brand) : own ? p.storeName : t("itWiz");
  return `<div class="sth${small ? " sm" : ""}"><span class="sav${off || own ? "" : " wiz"}" aria-hidden="true">${esc(off ? initials(p.brand) : own ? initials(p.storeName) : "W")}</span><div class="stn"><h2>${esc(name)}</h2>${off ? badge() : own ? `<span class="small">${esc(L("Seller checked by WIZ", "በWIZ የተረጋገጠ ሻጭ"))}</span>` : ""}</div></div>
    <dl class="stat">
      <div><dt>${esc(t("stI"))}</dt><dd>${st.items}</dd></div>
      ${own ? `<div><dt>${esc(L("City", "ከተማ"))}</dt><dd>${esc(p.storeCity || "–")}</dd></div>` : `<div><dt>${esc(t("stS")(shop))}</dt><dd>${st.shop ? `<svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${esc(st.shop)}` : "–"}</dd></div>`}
      <div><dt>${esc(t("stW"))}</dt><dd>${st.wiz ? `<svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${esc(st.wiz)} <small>(${st.wizN})</small>` : `<small>${esc(t("stNew"))}</small>`}</dd></div>
    </dl>`;
}
function drawStore(sp, cat) {
  const box = $("#sthead"),
    on = !!sp;
  $("#v-shop").classList.toggle("instore", on);
  box.classList.toggle("hide", !on);
  $("#q").placeholder = on ? t("stQ") : t("qPh3");
  if (!on) {
    state.storeTab = "p";
    $("#strv").classList.add("hide");
    $("#products").classList.remove("instab");
    return;
  }
  const off = sp.storeKind === "official",
    st = storeStats(cat),
    shop = sp.shop || "Shopee";
  box.innerHTML = `<a class="back" href="#shop" aria-label="${esc(t("storeAll"))}"><svg class="ic" aria-hidden="true"><use href="#i-back"/></svg><span>${esc(t("storeAll"))}</span></a>
    ${storeCard(sp, cat)}
    <p class="stabout">${esc(off ? t("storeD")(sp.brand, shop) : sp.storeKind === "shop" ? [sp.storeAbout, L("An independent seller on WIZ. We checked this shop before it opened, and we check each item before it shows here.", "በWIZ ላይ ያለ ራሱን የቻለ ሻጭ። ሱቁ ከመከፈቱ በፊት አረጋግጠናል፤ እያንዳንዱን እቃም እዚህ ከመታየቱ በፊት እናረጋግጣለን።")].filter(Boolean).join(" ") : t("stWizD"))}</p>
    <div class="sttabs" role="tablist"><button type="button" role="tab" data-st="p" aria-selected="${state.storeTab === "p"}">${esc(t("stTabP"))}</button><button type="button" role="tab" data-st="r" aria-selected="${state.storeTab === "r"}">${esc(t("stTabR")(st.wizN))}</button></div>`;
  $("#products").classList.toggle("instab", state.storeTab === "r");
  $("#strv").classList.toggle("hide", state.storeTab !== "r");
  if (state.storeTab === "r") drawStoreReviews(sp, cat);
}
function drawStoreReviews(sp, cat) {
  const st = storeStats(cat),
    shop = sp.shop || "Shopee",
    key = sp.storeSlug + ":" + st.wizN;
  const shopSum = st.shop ? `<p class="small">${esc(t("stShopSum")(shop, st.shop, kfmt(st.shopN)))}</p>` : "";
  const list = () =>
    storeRv.length
      ? storeRv
          .map(r => {
            const p = cat.find(x => x.id === r.product_id) || {};
            return `<figure class="rv srv"><a class="srvp" href="#item/${esc(r.product_id)}"><img src="${esc(p.img || "")}" alt="" width="44" height="44" loading="lazy"><span>${esc(L(p.en || "", p.am || p.en || ""))}</span></a><div class="stars" aria-label="${r.stars} ${esc(t("rvStars"))}">${starLine(r.stars)}</div>${r.body ? `<p>${esc(r.body)}</p>` : ""}<figcaption>${esc(r.name || t("rvAnon"))}</figcaption></figure>`;
          })
          .join("")
      : `<p class="small">${esc(t("stRvNone"))}</p>`;
  if (storeRvFor === key) {
    $("#strv").innerHTML = list() + shopSum;
    return;
  }
  storeRvFor = key;
  storeRv = [];
  $("#strv").innerHTML = (st.wizN ? "" : list()) + shopSum;
  if (!st.wizN) return;
  Promise.all(
    cat
      .filter(p => RT[p.id] && +RT[p.id].n)
      .map(p =>
        api
          .productReviews(p.id)
          .then(rs => (rs || []).map(r => ({...r, product_id: r.product_id || p.id})))
          .catch(() => [])
      )
  ).then(all => {
    if (storeRvFor !== key) return;
    storeRv = all.flat().sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
    if (state.storeTab === "r" && state.store === sp.storeSlug) $("#strv").innerHTML = list() + shopSum;
  });
}
$("#sthead").addEventListener("click", e => {
  const b = e.target.closest("[data-st]");
  if (!b || b.dataset.st === state.storeTab) return;
  state.storeTab = b.dataset.st;
  renderCat();
});

export {drawStore, initials, storeCard};
