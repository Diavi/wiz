import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {catName, loadProducts} from "./products.js";
import {sizeName} from "./shared.js";

// SELLERS: shops that applied on the seller page, and their new or changed items.
// Nothing from a seller shows to buyers until it is approved here. A note you write when turning something down is shown to the seller.
let apps = [],
  waitItems = [];
const acc1 = s => (Array.isArray(s.seller_accounts) ? s.seller_accounts[0] : s.seller_accounts) || {};
const SLS = {
  pending: ["Waiting for you", "s0"],
  approved: ["Open", "s4"],
  paused: ["Paused", ""],
  rejected: ["Turned down", ""]
};
async function loadSellers() {
  try {
    [apps, waitItems] = await Promise.all([api.sellerApps(), api.waitingProducts()]);
  } catch (e) {
    $("#sllist").innerHTML = `<p class="err">Could not load sellers. ${esc(e.message || "")}</p>`;
    return;
  }
  const n = apps.filter(s => s.status === "pending").length,
    m = waitItems.filter(p => p.review === "pending").length;
  $("#slhead").textContent = n ? `Sellers: ${n} waiting for you` : "Sellers";
  $("#sihead").textContent = m ? `Items from sellers: ${m} waiting for you` : "Items from sellers";
  const order = {pending: 0, rejected: 1, paused: 2, approved: 3};
  $("#sllist").innerHTML = apps.length
    ? apps
        .slice()
        .sort((a, b) => order[a.status] - order[b.status])
        .map(s => {
          const a = acc1(s),
            [lab, cls] = SLS[s.status] || [s.status, ""];
          return `<div class="panel" style="margin-top:10px" data-sid="${esc(s.id)}">
      <div class="stepper"><b>${esc(s.name)}</b><span class="pill ${cls}">${esc(lab)}</span>${s.status === "approved" ? `<a class="small" href="index.html#store/${esc(s.slug)}" target="_blank" rel="noopener">See the shop</a>` : ""}</div>
      <div class="kv"><div><span>Phone (Telegram)</span>${esc(a.phone || "")}</div><div><span>City or area</span>${esc(s.city || "")}</div><div><span>Sells</span>${esc(a.sells || "")}</div><div><span>Applied</span>${esc(new Date(s.created_at).toLocaleDateString("en-GB"))}</div></div>
      ${s.about ? `<p style="margin:0 0 10px">${esc(s.about)}</p>` : ""}
      <div class="ph" data-doc></div>
      ${a.doc_path ? `<button type="button" data-sl="doc" data-path="${esc(a.doc_path)}">See the shop or licence photo</button>` : `<p class="small">No photo sent.</p>`}
      <label for="sn-${esc(s.id)}" style="margin-top:12px">Note to the seller (they see it when you turn down or pause the shop)</label>
      <input id="sn-${esc(s.id)}" maxlength="300" value="${esc(a.staff_note || "")}" placeholder="e.g. The photo is not clear. Please send a photo of the shop front.">
      <div class="acts" style="margin-top:10px">
        ${s.status !== "approved" ? `<button type="button" class="p" data-sl="approved">${s.status === "paused" ? "Open the shop again" : "Approve the shop"}</button>` : ""}
        ${s.status === "pending" ? `<button type="button" data-sl="rejected">Turn down</button>` : ""}
        ${s.status === "approved" ? `<button type="button" data-sl="paused">Pause the shop</button>` : ""}
        <span class="err"></span></div>
    </div>`;
        })
        .join("")
    : `<p class="small">No one has applied to sell yet. The seller page is seller.html.</p>`;
  $("#silist").innerHTML = waitItems.length
    ? waitItems
        .map(
          p => `<div class="panel" style="margin-top:10px" data-pid="${p.id}">
      <div class="prow" style="border-top:0;padding-top:0"><img src="${esc(p.img || "")}" alt="" loading="lazy">
        <div><b>${esc(p.en)}</b>${p.am ? `<div class="small">${esc(p.am)}</div>` : ""}<div class="small">${esc(p.price)} THB · ${esc(sizeName[p.size] || "")} · ${esc(catName[p.cat] || p.cat || "")} · ${esc(p.sellers?.name || "")}</div>
        ${(p.colors || []).length || (p.sizes || []).length ? `<div class="small">${esc([(p.colors || []).join(", "), (p.sizes || []).join(", ")].filter(Boolean).join(" · "))}</div>` : ""}</div>
        <span class="pill ${p.review === "pending" ? "s0" : ""}">${p.review === "pending" ? "Waiting for you" : "Turned down"}</span></div>
      <label for="pn-${p.id}">Note to the seller (they see it if you turn the item down)</label>
      <input id="pn-${p.id}" maxlength="300" value="${esc(p.review_note || "")}" placeholder="e.g. Please add a clearer photo of the item itself.">
      <div class="acts" style="margin-top:10px"><button type="button" class="p" data-si="approved">Approve</button>${p.review === "pending" ? `<button type="button" data-si="rejected">Turn down</button>` : ""}<span class="err"></span></div>
    </div>`
        )
        .join("")
    : `<p class="small">No seller items are waiting.</p>`;
}
$("#sellers").addEventListener("click", async e => {
  const b = e.target.closest("button[data-sl],button[data-si]");
  if (!b) return;
  const box = b.closest(".panel"),
    errEl = box.querySelector(".err"),
    noteEl = box.querySelector("input");
  if (b.dataset.sl === "doc") {
    b.disabled = true;
    const url = await api.docUrl(b.dataset.path).catch(() => "");
    box.querySelector("[data-doc]").innerHTML = url
      ? `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Shop or licence photo" style="width:220px;height:auto;max-height:260px"></a>`
      : `<p class="err">Could not open the photo.</p>`;
    b.remove();
    return;
  }
  const status = b.dataset.sl || b.dataset.si,
    note = noteEl.value.trim();
  if ((status === "rejected" || status === "paused") && !note) {
    errEl.textContent = "Please write a short note, so the seller knows what to fix.";
    noteEl.focus();
    return;
  }
  b.disabled = true;
  errEl.textContent = "";
  try {
    if (b.dataset.sl) await api.setSellerStatus(box.dataset.sid, status, status === "approved" ? "" : note);
    else await api.reviewProduct(+box.dataset.pid, status, status === "approved" ? "" : note);
  } catch (x) {
    b.disabled = false;
    errEl.textContent = x.message || "Failed";
    return;
  }
  loadSellers();
  loadProducts();
});

export {loadSellers};
