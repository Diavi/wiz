import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {addToBag, flashAdded, renderBar} from "./bag.js";
import {FIT, RT, badge, birrOne, cnt, fitLine, prods, refOf, renderCat, wizLine, wsMin} from "./catalog.js";
import {L, t} from "./lang.js";
import {openPick} from "./picker.js";
import {starLine} from "./reviews.js";
import {go} from "./router.js";
import {storeCard} from "./store.js";
import {addBulk, bulk} from "./wholesale.js";

// THE PRODUCT PAGE (#item/12), like a product page on Shopee: photo, price, the store it comes from,
// then reviews: WIZ buyers' own reviews first, then the shop's rating, clearly labelled as the shop's.
let itemRv = [],
  itemRvFor = null;
const findItem = id => prods().find(p => String(p.id) === String(id));
// How long the item takes to reach the buyer, as its seller set it. Items without a number show nothing.
// Price, delivery and returns, in three short lines (the full rules are on the terms page).
function infoBox(p) {
  const deliv = t("infoDeliv") + (abroad(p.market) ? " " + t("infoDelivAbroad") : "");
  const line = (h, x) => `<li><b>${esc(t(h))}</b> ${esc(x)}</li>`;
  return `<section class="itinfo"><h2>${esc(t("infoT"))}</h2><ul class="infol">
    ${line("infoPriceH", t("infoPrice"))}${line("infoDelivH", deliv)}${line("infoRetH", t("infoRet"))}
  </ul><a href="terms.html">${esc(t("infoTerms"))}</a></section>`;
}
function dayLine(p) {
  return +p.days > 0
    ? `<span class="pdy"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>${esc(t("arrive")(+p.days) + fromTxt(p, state.lang === "am" ? "፣ " : ", "))}</span>`
    : "";
}
// Items that come from abroad (WIZ's own Thai items): " · from Thailand". Items from shops in Ethiopia (market "et"): nothing.
const abroad = m => (m || "th") !== "et";
function fromTxt(p, sep) {
  if (!abroad(p.market)) return "";
  const m = ((state.settings && state.settings.markets) || []).find(x => x.id === (p.market || "th"));
  return m ? sep + t("fromM")(L(m.name, m.am || m.name)) : "";
}
function renderItem() {
  const p = findItem(state.itemId),
    box = $("#itbox");
  if (!p) {
    box.innerHTML = `<div class="bar2"><a class="back" href="#shop" aria-label="${esc(t("itBack"))}"><svg class="ic" aria-hidden="true"><use href="#i-back"/></svg></a><b></b><span></span></div><p class="empty">${esc(t("itNone"))}</p>`;
    return;
  }
  const ws = state.mode === "ws" && p.ws,
    nm = L(p.en || "", p.am || p.en || ""); // items a seller doesn't sell wholesale show the normal price
  const mine = prods().filter(x => x !== p && x.storeSlug && x.storeSlug === p.storeSlug);
  const added = ws && bulk.some(x => x.link === refOf(p));
  const price = ws
    ? `<span class="pp">${esc(t("wsEach")(fmt(birrOne(p))))}</span><span class="pws">${esc(t("wsAsk"))}</span>`
    : `<span class="pp">${fmt(birrOne(p))} <small>${esc(t("birr"))}</small></span>${+p.addis > birrOne(p) ? `<span class="pad">${esc(t("catAddis"))} ${fmt(+p.addis)} ${esc(t("birr"))}</span>` : ""}`;
  const shopLine =
    +p.rating || cnt(p)
      ? `${+p.rating ? `<svg class="ic" aria-hidden="true"><use href="#i-star"/></svg><b>${esc((+p.rating).toFixed(1))}</b>` : ""}${+p.rating && cnt(p) ? " · " : ""}${esc(cnt(p))}`
      : "";
  const seen = p.checked
    ? new Date(p.checked + "T12:00:00").toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {
        day: "numeric",
        month: "short"
      })
    : "";
  const r = RT[p.id];
  box.innerHTML = `<div class="bar2"><a class="back" href="#${esc(state.itemFrom || "shop")}" id="itback" aria-label="${esc(t("itBack"))}"><svg class="ic" aria-hidden="true"><use href="#i-back"/></svg></a><b></b><span></span></div>
  <div class="itg">
    <div class="itim"><img src="${esc(p.img || "")}" alt="${esc(nm)}" width="600" height="600">${p.brand ? badge() : ""}</div>
    <div class="itb">
      <h1 class="itn">${esc(nm)}</h1>
      <div class="itp">${price}</div>
      ${dayLine(p)}
      ${r && +r.n ? `<a class="pwz" href="#rv"><svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${esc(wizLine(p))}</a>` : ""}
      ${shopLine ? `<span class="prs">${esc(t("rateOn")(p.shop || "Shopee"))} ${shopLine}</span>` : ""}
      ${p.photos ? `<span class="pph"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>${esc(t("catPhotos"))}</span>` : ""}
      ${seen ? `<span class="pck">${esc(t("catSeen"))} ${esc(seen)}</span>` : ""}
      <!-- the buy bar: on phones it stays at the bottom of the screen while you scroll; on computers it sits here -->
      <div class="itbar"><div class="itbp"><b>${ws ? esc(t("wsEach")(fmt(birrOne(p)))) : `${fmt(birrOne(p))} <small>${esc(t("birr"))}</small>`}</b>${+p.days > 0 ? `<span>${esc(t("arriveS")(+p.days) + fromTxt(p, " · "))}</span>` : ""}</div>
      <button type="button" class="${added ? "ghost" : "p"} go" id="itadd">${esc(t(ws ? (added ? "wsIn" : "wsBtn") : "catBtn2"))}</button>${ws ? "" : `<a class="itbag hide" id="itbag" href="#estimate" aria-label="${esc(t("bagGo"))}"><svg class="ic" aria-hidden="true"><use href="#i-bag"/></svg><i id="itbagn"></i></a>`}</div>
      <a class="itst" href="#store/${esc(encodeURIComponent(p.storeSlug || "wiz"))}">
        <span class="small">${esc(t("itSold"))}</span>
        ${storeCard(
          p,
          prods().filter(x => x.storeSlug === p.storeSlug),
          true
        )}
        <span class="btn">${esc(t("itVisit"))}<svg class="ic" aria-hidden="true"><use href="#i-chev"/></svg></span>
      </a>
      ${infoBox(p)}
    </div>
  </div>
  <section class="itrv" id="rv">
    <h2>${esc(t("pkrvT"))}${r && +r.n ? ` <small>${esc(wizLine(p))}</small>` : ""}</h2>
    <div id="itrvl">${r && +r.n ? "" : `<p class="small">${esc(t("pkrvNone"))}</p>`}</div>
    ${
      shopLine
        ? `<h2>${esc(t("itShopRevT")(p.shop || "Shopee"))} <small>${shopLine}</small></h2>
    <p class="small">${esc(t("itShopRevD")(p.shop || "Shopee"))}${p.photos ? " " + esc(t("catPhotos")) + "." : ""}</p>
    ${/^https:\/\//.test(p.link || "") ? `<a class="pln" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(t("itRead")(p.shop || "Shopee"))}</a>` : ""}`
        : ""
    }
  </section>
  ${
    mine.length
      ? `<section class="itmore"><h2>${esc(t("itMore"))}</h2><div class="rrow">${mine
          .slice(0, 10)
          .map(
            x =>
              `<a class="rc" href="#item/${esc(x.id)}"><img src="${esc(x.img || "")}" alt="" loading="lazy" width="140" height="140"><span class="pn">${esc(L(x.en || "", x.am || x.en || ""))}</span><b>${fmt(birrOne(x))} ${esc(t("birr"))}</b></a>`
          )
          .join("")}</div></section>`
      : ""
  }`;
  drawItemReviews(p);
  renderBar();
  if (r && +r.n && itemRvFor !== p.id) {
    itemRvFor = p.id;
    itemRv = [];
    api
      .productReviews(p.id)
      .then(rs => {
        itemRv = rs || [];
        if (state.itemId != null && String(state.itemId) === String(p.id)) drawItemReviews(p);
      })
      .catch(e => console.error(e));
  }
}
function drawItemReviews(p) {
  if (itemRvFor !== p.id || !itemRv.length) return;
  const fl = fitLine(p);
  $("#itrvl").innerHTML =
    (fl ? `<p class="small fitsum">${esc(fl)}</p>` : "") +
    itemRv
      .map(
        r =>
          `<figure class="rv"><div class="stars" aria-label="${r.stars} ${esc(t("rvStars"))}">${starLine(r.stars)}</div>${FIT[r.fit] ? `<span class="fittag">${esc(t(FIT[r.fit]))}</span>` : ""}${r.body ? `<p>${esc(r.body)}</p>` : ""}<figcaption>${esc(r.name || t("rvAnon"))}${r.created_at ? " · " + esc(new Date(r.created_at).toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {day: "numeric", month: "short"})) : ""}</figcaption></figure>`
      )
      .join("");
}
$("#itbox").addEventListener("click", e => {
  const b = e.target.closest("#itadd");
  if (!b) return;
  const p = findItem(state.itemId);
  if (!p) return;
  if (state.mode === "ws") {
    if (bulk.some(x => x.link === refOf(p))) {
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
  if ((p.colors || []).length || (p.sizes || []).length) {
    openPick(p, b);
    return;
  }
  if (addToBag(p, "", "", 1)) flashAdded(b);
});

export {abroad, dayLine, fromTxt, renderItem};
