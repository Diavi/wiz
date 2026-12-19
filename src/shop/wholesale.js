import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {keepDetails} from "./account.js";
import {renderCat, wsMin} from "./catalog.js";
import {orderErr} from "./checkout.js";
import {L, t} from "./lang.js";
import {remember} from "./track.js";
import {TELEGRAM} from "../config.js";

// Wholesale quote list. Saved on this phone, so it is still there when the buyer comes back.
let bulk = [];
try {
  bulk = (JSON.parse(localStorage.getItem("wiz-bulk")) || []).filter(x => x && x.name);
} catch (e) {}
const saveBulk = () => {
  try {
    localStorage.setItem("wiz-bulk", JSON.stringify(bulk));
  } catch (e) {}
};
function addBulk(x) {
  const same = x.link && bulk.find(b => b.link === x.link);
  if (same) same.qty = Math.min(9999, (+same.qty || 0) + x.qty);
  else if (bulk.length < 30) bulk.push(x);
  saveBulk();
}
function renderBulk() {
  $("#wsl").textContent = t("wsLead")(wsMin());
  $("#wlist").innerHTML = !bulk.length
    ? `<p class="empty">${esc(t("wsEmpty"))}</p>`
    : bulk
        .map(
          (x, i) => `<div class="witem" data-i="${i}">
    ${x.img ? `<img src="${esc(x.img)}" alt="" width="64" height="64">` : `<span class="wph"><svg class="ic" aria-hidden="true"><use href="#i-bag"/></svg></span>`}
    <div class="wbody"><b>${esc(x.name || x.link || "")}</b>${+x.birr ? `<span class="small">${esc(t("wsEach")(fmt(+x.birr)))}</span>` : ""}
    <div class="wrow"><div class="step"><button type="button" data-a="dec" aria-label="${esc(t("less"))}">−</button><input data-k="qty" type="number" min="1" step="1" inputmode="numeric" aria-label="${esc(t("lQty"))}" value="${esc(x.qty)}"><button type="button" data-a="inc" aria-label="${esc(t("more"))}">+</button></div>
    <button type="button" class="ghost" data-a="rm">${esc(t("remove"))}</button></div></div></div>`
        )
        .join("");
  bulkSum();
}
// What the quote list costs at the sellers' normal prices. The wholesale price is lower.
const bulkUsual = () => bulk.reduce((a, x) => a + (+x.birr || 0) * Math.max(1, Math.floor(+x.qty) || 1), 0);
function bulkSum() {
  const n = bulk.reduce((a, x) => a + (+x.qty || 0), 0),
    usual = bulkUsual();
  const lines = [];
  if (n && n < wsMin()) lines.push(t("wsNeed")(wsMin(), n));
  else if (n) lines.push(t("wsCount")(n) + ".");
  if (usual) lines.push(t("wsUsual2")(fmt(usual)));
  $("#wsum").textContent = lines.join(" ");
}
$("#wlist").addEventListener("click", e => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const i = +b.closest("[data-i]").dataset.i,
    x = bulk[i],
    step = 1;
  if (b.dataset.a === "rm") bulk.splice(i, 1);
  if (b.dataset.a === "inc") x.qty = Math.min(9999, (Math.floor(+x.qty) || 0) + step);
  if (b.dataset.a === "dec") x.qty = Math.max(1, (Math.floor(+x.qty) || 1) - step);
  saveBulk();
  renderBulk();
});
$("#wlist").addEventListener("input", e => {
  const f = e.target.closest('input[data-k="qty"]');
  if (!f) return;
  bulk[+f.closest("[data-i]").dataset.i].qty = Math.max(1, Math.min(9999, Math.floor(+f.value) || 1));
  saveBulk();
  bulkSum();
});
$("#wpick").addEventListener("click", () => {
  state.mode = "ws";
  try {
    localStorage.setItem("wiz-mode", state.mode);
  } catch (x) {}
  renderCat();
});
$("#wf").addEventListener("submit", async e => {
  e.preventDefault();
  $("#werr").textContent = "";
  const n = bulk.reduce((a, x) => a + (Math.floor(+x.qty) || 0), 0),
    phone = $("#wph").value.trim();
  if (!bulk.length) {
    $("#werr").textContent = t("wsEmpty");
    return;
  }
  if (n < wsMin()) {
    $("#werr").textContent = t("wsNeed")(wsMin(), n);
    return;
  }
  if (phone.replace(/\D/g, "").length < 9) {
    $("#werr").textContent = t("needPhone");
    return;
  }
  const b = $("#wsend"),
    bt = b.querySelector("span");
  b.disabled = true;
  bt.textContent = t("sending");
  try {
    const clean = bulk.map(x => ({pid: x.pid, name: String(x.name || ""), qty: Math.max(1, Math.floor(+x.qty) || 1)}));
    const note = $("#wnote").value.trim().slice(0, 500);
    const o = {
      kind: "wholesale",
      items: clean.map(x => ({pid: x.pid, qty: x.qty})),
      name: $("#wnm").value.trim(),
      phone,
      city: $("#wcity").value.trim(),
      buyer_note: note
    };
    const code = await api.createOrder(o);
    const site = location.href.split("#")[0].split("?")[0];
    $("#wcode").textContent = code;
    $("#wmsg").textContent =
      `WIZ ${t("wsMsg")} ${code} (${n} ${t("wsPieces")})\n` +
      clean.map((x, i) => `${i + 1}. ${x.name} × ${x.qty}`).join("\n") +
      (note ? `\n${t("wsNoteL")}: ${note}` : "") +
      `\n${o.name || "-"} · ${phone}\n${L("Track", "ይከታተሉ")}: ${site}#${code}`;
    $("#wtg").href = "https://t.me/" + encodeURIComponent(TELEGRAM);
    $("#wtrack").href = "#" + code;
    $("#wdone").classList.remove("hide");
    $("#wf").classList.add("hide");
    remember(code);
    keepDetails(o);
    bulk = [];
    saveBulk();
    renderCat();
    scrollTo(0, 0);
  } catch (err) {
    $("#werr").textContent = orderErr(err);
    console.error(err);
  }
  b.disabled = false;
  bt.textContent = t("wsSend");
});
$("#wcp").addEventListener("click", () => {
  navigator.clipboard.writeText($("#wmsg").textContent).then(
    () => {
      $("#wcpn").textContent = t("copied");
    },
    () => {
      $("#wcpn").textContent = t("copyFail");
    }
  );
});

export {addBulk, bulk, renderBulk};
