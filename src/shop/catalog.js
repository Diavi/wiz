import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {addToBag, flashAdded, renderBar} from "./bag.js";
import {fromTxt, renderItem} from "./item.js";
import {L, t} from "./lang.js";
import {openPick} from "./picker.js";
import {go} from "./router.js";
import {drawStore} from "./store.js";
import {addBulk, bulk} from "./wholesale.js";

// The shop: products picked from trusted sellers, with search, categories and a Brands section.
// Two modes: "For me" adds items to the bag; "Wholesale" adds them to a quote list for 10+ pieces.

try {
  state.mode = localStorage.getItem("wiz-mode") === "ws" ? "ws" : "me";
} catch (e) {}
const CATS = [
  ["all", "cAll"],
  ["dress", "cDress"],
  ["set", "cSet"],
  ["sleep", "cSleep"],
  ["beauty", "cBeauty"],
  ["bag", "cBag"],
  ["shoes", "cShoes"],
  ["sport", "cSport"]
];
const prods = () => api.products();
// how many bought it: the sold count when we know it, otherwise the number of reviews (a lower bound)
const cnt = p => (+p.sold ? t("catSold")(+p.sold) : +p.reviews ? t("catRev")(+p.reviews) : "");
// Every item's price is set by its seller, in birr. That is the price the buyer pays for one.
const birrOne = p => +p.birr || 0;
const wsMin = () => (+state.settings.wholesale_min > 1 ? +state.settings.wholesale_min : 10);
// search matches the name in both languages, the brand, the shop and the category
const fold = x => String(x || "").toLowerCase();
// Each item's reference in an order and in the quote list: its shop link, or for items from WIZ sellers (no outside link) its own page here.
const refOf = p => p.link || location.href.split("#")[0].split("?")[0] + "#item/" + p.id;
const hit = (p, q) =>
  !q ||
  q
    .split(/\s+/)
    .every(w =>
      [p.en, p.am, p.brand, p.seller, p.shop, p.cat, t((CATS.find(c => c[0] === p.cat) || [])[1] || "")].some(v =>
        fold(v).includes(w)
      )
    );
// WIZ buyer reviews per product: star average and count, from approved reviews only
let RT = {};
async function loadRatings() {
  try {
    RT = Object.fromEntries((await api.productRatings()).map(r => [r.id, r]));
  } catch (e) {
    console.error(e);
  }
  renderCat();
}
const wizLine = p => {
  const r = RT[p.id];
  return r && +r.n ? t("wizRev")((+r.avg).toFixed(1), +r.n) : "";
};
// What most buyers said about the size, from the size notes on approved reviews ("Runs small" and so on)
const FIT = {small: "fitS", true: "fitT", large: "fitL"};
const fitLine = p => {
  const r = RT[p.id];
  if (!r) return "";
  const ks = Object.keys(FIT),
    n = ks.reduce((a, k) => a + (+r[k] || 0), 0);
  if (!n) return "";
  const top = ks.reduce((a, k) => ((+r[k] || 0) > (+r[a] || 0) ? k : a));
  return t("fitSum")(t(FIT[top]), +r[top], n);
};
// the "Original" badge on items from the brand's own official store
const badge = () =>
  `<span class="pbadge"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>${esc(t("orig"))}</span>`;
function renderCat() {
  // a store page (#store/nike) shows only that store's items, under a short note on who runs it
  const all = prods(),
    sp = state.store && all.find(p => p.storeSlug === state.store);
  if (!sp) state.store = "";
  const cat = sp ? all.filter(p => p.storeSlug === state.store) : all;
  drawStore(sp, cat);
  $("#sthead").classList.toggle("hide", !sp);
  const have = new Set(cat.map(p => p.cat));
  const brands = [...new Set(cat.map(p => p.brand).filter(Boolean))];
  const chips = CATS.filter(([k]) => k === "all" || have.has(k)).concat(brands.length ? [["brands", "cBrands"]] : []);
  if (!chips.some(([k]) => k === state.cat)) state.cat = "all";
  if (!brands.includes(state.brand)) state.brand = "";
  // Brands: a second row of chips, one per brand, and only items from the brand's own official store
  // Brands: one chip per brand; each opens that brand's store page
  $("#bchips").innerHTML =
    state.cat === "brands" && !sp
      ? `<button type="button" data-b="" aria-pressed="true">${esc(t("cBrandAll"))}</button>` +
        brands
          .map(b => {
            const s = cat.find(p => p.brand === b).storeSlug;
            return `<a class="btn" href="#store/${esc(encodeURIComponent(s))}">${esc(b)}</a>`;
          })
          .join("")
      : "";
  $("#bnote").classList.toggle("hide", state.cat !== "brands" || !!sp);
  $("#cchips").innerHTML =
    chips.length > 2
      ? chips
          .map(
            ([k, tk]) => `<button type="button" data-c="${k}" aria-pressed="${k === state.cat}">${esc(t(tk))}</button>`
          )
          .join("")
      : "";
  const q = fold(state.query).trim(),
    ws = state.mode === "ws",
    inQuote = new Set(bulk.map(x => x.link));
  const list = cat
    .map(p => [p, all.indexOf(p)])
    .filter(
      ([p]) =>
        hit(p, q) &&
        (!ws || p.ws) &&
        (state.cat === "all" ||
          (state.cat === "brands" ? p.brand && (!state.brand || p.brand === state.brand) : p.cat === state.cat))
    );
  $("#cgrid").innerHTML = list
    .map(([p, i]) => {
      const added = ws && inQuote.has(refOf(p));
      const price = ws
        ? `<span class="pp">${esc(t("wsEach")(fmt(birrOne(p))))}</span><span class="pws">${esc(t("wsAsk"))}</span>`
        : `<span class="pp">${fmt(birrOne(p))} <small>${esc(t("birr"))}</small></span>`; // the Addis shop price shows on the item page
      // A card, kept short for phones: a clean photo, the Original badge, the name (2 lines at most),
      // the price with a small round "add" button, then 3 small grey lines: the rating, the days to arrive, and who sells it.
      // Tapping anywhere else on the card opens the item page, where the full details are.
      const rate = wizLine(p)
        ? `<span class="pwz"><svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${esc(wizLine(p))}</span>`
        : +p.rating || cnt(p)
          ? `<span class="prs">${esc(t("rateOn")(p.shop || "Shopee"))} ${+p.rating ? `<svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${esc((+p.rating).toFixed(1))}` : ""}${+p.rating && cnt(p) ? " · " : ""}${esc(cnt(p))}</span>`
          : "";
      const seller =
        p.storeKind === "official" && p.brand ? t("brandOff")(p.brand) : p.storeName || p.seller || p.shop || "";
      return `<article class="pc${ws ? " ws" : ""}" id="p${i}"><a class="pim" href="#item/${esc(p.id)}" tabindex="-1" aria-hidden="true"><img src="${esc(p.img || "")}" alt="" loading="lazy" decoding="async" width="300" height="300"></a><div class="pb">
      ${p.brand ? badge() : ""}
      <a class="pn" href="#item/${esc(p.id)}">${esc(L(p.en || "", p.am || p.en || ""))}</a>
      <div class="pprow">${price}${ws ? "" : `<button type="button" class="p pqa" data-p="${i}" aria-label="${esc(t("catBtn2"))}"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg></button>`}</div>
      <div class="pmeta">${rate}${+p.days > 0 ? `<span class="pdy"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>${esc(t("arriveS")(+p.days) + fromTxt(p, " · "))}</span>` : ""}<span class="pst">${esc(seller)}</span></div>
      ${ws ? `<button type="button" class="${added ? "ghost" : "p"} pwb" data-p="${i}"${added ? ` data-in="1"` : ""}>${esc(t(added ? "wsIn" : "wsBtn"))}</button>` : ""}
    </div></article>`;
    })
    .join("");
  $("#cnone").classList.toggle("hide", list.length > 0);
  $("#products").classList.toggle("hide", !cat.length);
  $("#pfail").classList.toggle("hide", !api.productsFailed());
  // the two modes
  document.querySelectorAll("#mode [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === state.mode));
  $("#mwsd").textContent = t("wsMinD")(wsMin());
  $("#wsnote").classList.toggle("hide", !ws);
  renderBar();
  if (state.view === "item") renderItem();
}
$("#cchips").addEventListener("click", e => {
  const b = e.target.closest("button[data-c]");
  if (b) {
    state.cat = b.dataset.c;
    state.brand = "";
    renderCat();
  }
});
$("#bchips").addEventListener("click", e => {
  const b = e.target.closest("button[data-b]");
  if (b) {
    state.brand = b.dataset.b;
    renderCat();
  }
});
$("#q").addEventListener("input", () => {
  state.query = $("#q").value;
  renderCat();
});
$("#mode").addEventListener("click", e => {
  const b = e.target.closest("[data-m]");
  if (!b || b.dataset.m === state.mode) return;
  state.mode = b.dataset.m;
  try {
    localStorage.setItem("wiz-mode", state.mode);
  } catch (x) {}
  renderCat();
});
// A product's button. For me: put it in the bag (the order form). Wholesale: put it in the quote list.
$("#cgrid").addEventListener("click", e => {
  const b = e.target.closest("button[data-p]");
  if (!b) return;
  const p = prods()[+b.dataset.p];
  if (!p) return;
  if (state.mode === "ws") {
    if (b.dataset.in) {
      go("wholesale");
      return;
    }
    addBulk({
      pid: p.id || null,
      market: p.market || "th",
      shop: p.shop,
      link: refOf(p),
      name: p.en || "",
      img: p.img || "",
      birr: birrOne(p),
      size: p.size || "s",
      qty: wsMin()
    });
    renderCat();
    return;
  }
  // Items with colours or sizes open the chooser first; the rest go straight in the bag.
  if ((p.colors || []).length || (p.sizes || []).length) {
    openPick(p, b);
    return;
  }
  if (addToBag(p, "", "", 1)) flashAdded(b);
});

// When the items couldn't load (a weak connection), the buyer can try again without reloading the page.
$("#pretry").addEventListener("click", async () => {
  const b = $("#pretry");
  b.disabled = true;
  await api.loadProducts();
  b.disabled = false;
  renderCat();
  loadRatings();
});

export {FIT, RT, badge, birrOne, cnt, fitLine, loadRatings, prods, refOf, renderCat, wizLine, wsMin};
