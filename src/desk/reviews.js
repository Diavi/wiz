import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {render} from "./orders.js";

// Reviews: new ones wait here until staff approve them. Only approved ones show on the shop.
// Two kinds: order reviews (the whole order) and item reviews (one product, shown on that product).
let reviews = [],
  previews = [];
const rvRow = (r, kind) => `<div class="panel" style="margin-top:10px">
    <div><b>${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</b>${kind === "p" ? ` · ${esc(r.products?.en || "Item " + r.product_id)}${r.fit ? ` · size: ${esc({small: "runs small", true: "true to size", large: "runs large"}[r.fit] || "")}` : ""}` : ` · ${esc(r.name || "No name")}`} · <a href="#" data-find="${esc(r.code)}">${esc(r.code)}</a> · ${esc(new Date(r.created_at).toLocaleDateString("en-GB"))}${r.approved ? ' · <span class="small">On the shop</span>' : " · <b>Waiting</b>"}</div>
    ${r.body ? `<p style="margin:6px 0">${esc(r.body)}</p>` : ""}
    <div class="acts">${r.approved ? `<button type="button" data-rv="hide" data-kind="${kind}" data-id="${r.id}">Hide from shop</button>` : `<button type="button" class="p" data-rv="ok" data-kind="${kind}" data-id="${r.id}">Approve</button>`}<button type="button" data-rv="del" data-kind="${kind}" data-id="${r.id}">Delete</button></div>
  </div>`;
async function loadReviews() {
  try {
    [reviews, previews] = await Promise.all([api.allReviews(), api.allProductReviews()]);
  } catch (e) {
    $("#rvlist").innerHTML = `<p class="err">Could not load reviews. ${esc(e.message || "")}</p>`;
    return;
  }
  const waiting = reviews.filter(r => !r.approved).length + previews.filter(r => !r.approved).length;
  $("#rvhead").textContent = waiting ? `Reviews: ${waiting} waiting for you` : "Reviews";
  $("#rvlist").innerHTML = reviews.length
    ? reviews.map(r => rvRow(r, "o")).join("")
    : `<p class="small">No order reviews yet.</p>`;
  $("#prvlist").innerHTML = previews.length
    ? previews.map(r => rvRow(r, "p")).join("")
    : `<p class="small">No item reviews yet.</p>`;
}
async function onReview(e) {
  const f = e.target.closest("[data-find]");
  if (f) {
    e.preventDefault();
    state.tab = "all";
    $("#q").value = f.dataset.find;
    render();
    $("#orders").scrollIntoView();
    return;
  }
  const b = e.target.closest("button[data-rv]");
  if (!b) return;
  const id = +b.dataset.id,
    item = b.dataset.kind === "p";
  // Delete takes two taps, so a slip of the finger never removes a review.
  if (b.dataset.rv === "del" && !b.dataset.sure) {
    b.dataset.sure = "1";
    b.textContent = "Tap again to delete";
    return;
  }
  b.disabled = true;
  try {
    if (b.dataset.rv === "del") await (item ? api.deleteProductReview(id) : api.deleteReview(id));
    else
      await (item
        ? api.updateProductReview(id, {approved: b.dataset.rv === "ok"})
        : api.updateReview(id, {approved: b.dataset.rv === "ok"}));
  } catch (x) {
    b.disabled = false;
    b.insertAdjacentHTML("afterend", ` <span class="err">${esc(x.message || "Failed")}</span>`);
    return;
  }
  loadReviews();
}
$("#rvlist").addEventListener("click", onReview);
$("#prvlist").addEventListener("click", onReview);
$("#q").addEventListener("input", render);

export {loadReviews};
