// Small helpers the desk's parts share: the shop's address, one order line, numbers and weight names.
import {esc} from "../lib/dom.js";

// The shop's address (the desk is admin.html in the same folder), for links to an order on Track.
const SITE = location.href
  .split("#")[0]
  .split("?")[0]
  .replace(/admin\.html$/, "");
// One line of an order on the desk: the item, which shop sells it, its birr price and the buyer's colour and size.
// Older orders (before sellers set birr prices) show the shop price abroad with its currency and the link.
function orderItem(o, m, it) {
  const birr = (o.currency || "") === "ETB",
    qty = +it.qty || 1,
    price = +it.price || 0;
  const cost = !price
    ? "price not given"
    : birr
      ? `${fmtN(price)} birr × ${esc(qty)} = <b>${fmtN(price * qty)} birr</b>`
      : `${esc(price)} ${esc(o.currency || m.cur)} × ${esc(qty)}`;
  const link = /^https?:\/\//i.test(it.link || "") ? ` · <a href="${esc(it.link)}" rel="noopener">Open</a>` : "";
  // When the shop has marked its part of a paid order ready (on its Seller Centre), the desk sees when.
  const readyAt = it.seller_id && (o.ready || {})[it.seller_id];
  const ready = readyAt
    ? ` · <b style="color:#1a7f37">Shop says ready</b> ${esc(new Date(readyAt).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}`
    : "";
  return `<li style="margin-bottom:8px">${it.name ? `<b>${esc(it.name)}</b>` : "Item"}${it.pid ? ` <span class="small">#${esc(it.pid)}</span>` : ""}
    <div class="small">Sold by <b>${esc(it.shop || "Shop not known")}</b>${+it.days ? ` · reaches the buyer in about ${esc(it.days)} days` : ""}${ready}</div>
    <div>${cost}${it.note ? ` · <b>${esc(it.note)}</b>` : ""}${birr ? "" : ` · ${esc(sizeName[it.size] || it.size || "")}`}${link}</div></li>`;
}
const fmtN = n => Math.round(+n || 0).toLocaleString("en-US");
const sizeName = {s: "Light", m: "Medium", l: "Heavy"};

export {SITE, fmtN, orderItem, sizeName};
