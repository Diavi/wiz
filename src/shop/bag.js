import {state} from "./state.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {birrOne, refOf} from "./catalog.js";
import {abroad} from "./item.js";
import {L, t} from "./lang.js";
import {go} from "./router.js";
import {bulk} from "./wholesale.js";

// The bag: the items the buyer picked in the shop, each with its seller's price in birr.
function renderItems() {
  $("#items").innerHTML = !state.bag.length
    ? `<p class="empty">${esc(t("noItems2"))}</p>`
    : state.bag.map(shopRow).join("");
}
// The colour and size the buyer chose, as one line: "Colour: Black · Size: UK 8"
const optLine = it =>
  [it.color && `${t("pkColor")}: ${it.color}`, it.fit && `${t("pkSize")}: ${it.fit}`].filter(Boolean).join(" · ");
// A shop item in the bag: photo, name, colour and size, price, quantity. No link or shop price to fill in.
function shopRow(it, i) {
  const each = +it.birr || 0;
  return `<div class="item citem" data-i="${i}"><img src="${esc(it.img || "")}" alt="" width="72" height="72"><div class="cb">
    <b>${esc(L(it.name || "", it.am || it.name || ""))}</b>
    ${optLine(it) ? `<span class="co">${esc(optLine(it))}</span>` : ""}
    <span class="cp">${fmt(each)} ${esc(t("birr"))} <small>${esc(t("each"))}</small></span>
    <div class="wrow"><div class="step"><button type="button" data-a="dec" aria-label="${esc(t("less"))}">−</button><input data-k="qty" type="number" min="1" step="1" inputmode="numeric" value="${esc(it.qty)}" aria-label="${esc(t("lQty"))}"><button type="button" data-a="inc" aria-label="${esc(t("more"))}">+</button></div>
    <button type="button" class="x" data-a="rm" aria-label="${esc(t("remove"))}"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div>
  </div></div>`;
}
$("#items").addEventListener("input", e => {
  const f = e.target.closest("[data-k]");
  if (!f) return;
  const box = f.closest("[data-i]"),
    it = state.bag[+box.dataset.i];
  it[f.dataset.k] = f.value;
  calc();
});
$("#items").addEventListener("click", e => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const i = +b.closest("[data-i]").dataset.i;
  if (b.dataset.a === "rm") state.bag.splice(i, 1);
  if (b.dataset.a === "inc") state.bag[i].qty = Math.min(99, (Math.floor(+state.bag[i].qty) || 1) + 1);
  if (b.dataset.a === "dec") state.bag[i].qty = Math.max(1, (Math.floor(+state.bag[i].qty) || 1) - 1);
  renderItems();
  calc();
});
// The bag total: each item's birr price times how many.
function bagSum() {
  let n = 0,
    total = 0;
  for (const it of state.bag) {
    const q = Math.max(1, Math.floor(+it.qty) || 1);
    n += q;
    total += (+it.birr || 0) * q;
  }
  return {n, total};
}
function calc() {
  const r = bagSum();
  $("#tot").textContent = fmt(r.total);
  $("#obTot").textContent = fmt(r.total);
  // Nothing to order while the bag is empty, so the Place order button is switched off until an item is added.
  const send = $("#send");
  if (send && !send.dataset.busy) send.disabled = !state.bag.length;
  renderBar(r);
  return r;
}

// The bar at the bottom of the shop. For me: the bag total and Check out. Wholesale: the pieces in the quote and Ask for price.
function renderBar(r) {
  if (!state.settings) return;
  const ws = state.mode === "ws",
    onShop = state.view === "shop";
  if (ws) {
    const n = bulk.reduce((a, x) => a + (+x.qty || 0), 0);
    $("#sbar").innerHTML =
      `<div><span class="small">${esc(t("wsT"))}</span><b>${esc(t("wsCount")(n))}</b></div><button type="button" class="p" data-go="wholesale"><span>${esc(t("wsGo"))}</span><svg class="ic" aria-hidden="true"><use href="#i-arrow"/></svg></button>`;
    $("#sbar").classList.toggle("hide", !n || state.view !== "shop");
    return;
  }
  r = r || bagSum();
  $("#sbar").innerHTML =
    `<div><span class="small">${esc(t("tot"))}</span><b>${fmt(r.total)} ${esc(t("birr"))}</b></div><button type="button" class="p" data-go="estimate"><span>${esc(t("sgo3"))}</span><svg class="ic" aria-hidden="true"><use href="#i-arrow"/></svg></button>`;
  $("#sbar").classList.toggle("hide", !r.total || !onShop);
  const ib = $("#itbag");
  if (ib) {
    ib.classList.toggle("hide", !r.n);
    $("#itbagn").textContent = r.n > 99 ? "99+" : r.n;
  }
  bagWhen();
}
// In the bag, the "when do items from abroad arrive" box shows only while the bag holds an item from abroad.
function bagWhen() {
  const b = $("#bag2");
  b.classList.toggle("hide", !b.innerHTML || !state.bag.some(it => abroad(it.market)));
}
$("#sbar").addEventListener("click", e => {
  const b = e.target.closest("[data-go]");
  if (b) go(b.dataset.go);
});
function flashAdded(b) {
  if (!b) return;
  if (b.classList.contains("pqa")) {
    // the small round button on a card: a tick for a moment, then the plus again
    const ic = b.querySelector("use");
    ic.setAttribute("href", "#i-check");
    b.classList.add("ok");
    b.setAttribute("aria-label", t("catAdded"));
    setTimeout(() => {
      ic.setAttribute("href", "#i-plus");
      b.classList.remove("ok");
      b.setAttribute("aria-label", t("catBtn2"));
    }, 1400);
    return;
  }
  b.textContent = t("catAdded");
  b.classList.add("ok");
  setTimeout(() => {
    b.textContent = t("catBtn2");
    b.classList.remove("ok");
  }, 1400);
}
// Put a shop item in the bag. The same item in the same colour and size only raises the quantity.
function addToBag(p, color, fit, qty) {
  const same = state.bag.find(it => it.link === refOf(p) && it.color === color && it.fit === fit);
  if (same) same.qty = Math.min(99, (Math.floor(+same.qty) || 1) + qty);
  else {
    if (state.bag.length >= 30) return false;
    state.bag.push({
      pid: p.id || null,
      market: p.market || "th",
      shop: p.shop,
      link: refOf(p),
      birr: birrOne(p),
      qty,
      size: p.size || "s",
      name: p.en || "",
      am: p.am || "",
      img: p.img || "",
      color,
      fit
    });
  }
  $("#done").classList.add("hide");
  renderItems();
  calc();
  return true;
}

export {addToBag, bagWhen, calc, flashAdded, renderBar, renderItems};
