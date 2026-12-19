// Prices and markets: fees, how buyers pay (with the QR picture), and the next shipment date.
import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";

let qr = "";
function showQr() {
  $("#qrprev").src = qr ? api.fileUrl(qr) : "";
  $("#qrprev").classList.toggle("hide", !qr);
  $("#qrdel").classList.toggle("hide", !qr);
}
$("#s_qr").addEventListener("change", async e => {
  const f = e.target.files[0];
  if (!f) return;
  $("#qrok").textContent = "Uploading…";
  try {
    qr = await api.uploadQr(f);
    showQr();
    $("#qrok").textContent = "Uploaded. Now press Save prices and markets.";
  } catch (err) {
    $("#qrok").textContent = "Not uploaded: " + (err.message || err);
  }
  e.target.value = "";
});
$("#qrdel").addEventListener("click", () => {
  qr = "";
  showQr();
  $("#qrok").textContent = "Removed. Press Save prices and markets.";
});
async function loadSettings() {
  state.settings = await api.settings();
  ["service", "fee_s", "fee_m", "fee_l", "wholesale_min", "bag_note", "pay_info"].forEach(k => {
    $("#s_" + k).value = state.settings[k] ?? "";
  });
  $("#s_bag_close").value = state.settings.bag_close || "";
  qr = state.settings.pay_qr || "";
  showQr();
  $("#s_bulk").value = (state.settings.bulk || []).map(t => `${t.min}:${t.off}`).join(", ");
  $("#s_partners").value = (state.settings.partners || [])
    .map(p => [p.name, p.area, p.does].filter(x => x !== undefined).join(" | "))
    .join("\n");
  $("#mks").innerHTML = state.settings.markets
    .map(
      (m, i) => `<div class="mk" data-i="${i}">
    <h3>${esc(m.name)} <span class="small">(${esc(m.cur)})</span></h3>
    <label class="chk"><input type="checkbox" data-k="open" ${m.open ? "checked" : ""}> Open for orders</label>
    <div class="row">
      <div><label>Rate: birr per 1 ${esc(m.cur)} (with your margin)</label><input data-k="mult" type="number" step="any" value="${esc(m.mult)}"></div>
      <div><label>Delivery to Addis (birr)</label><input data-k="delivery" type="number" value="${esc(m.delivery)}"></div>
    </div>
    <div class="full"><label>Shops, separated by commas</label><input data-k="shops" value="${esc(m.shops.join(", "))}"></div>
  </div>`
    )
    .join("");
}
$("#sf").addEventListener("submit", async e => {
  e.preventDefault();
  $("#sok").textContent = "";
  const markets = state.settings.markets.map((m, i) => {
    const box = $(`.mk[data-i="${i}"]`),
      v = k => box.querySelector(`[data-k="${k}"]`);
    return {
      ...m,
      open: v("open").checked,
      mult: +v("mult").value || 0,
      delivery: Math.round(+v("delivery").value || 0),
      shops: v("shops")
        .value.split(",")
        .map(s => s.trim())
        .filter(Boolean)
    };
  });
  const bad = markets.find(m => m.open && !m.mult);
  if (bad) {
    $("#sok").textContent = `Set a rate for ${bad.name} before opening it.`;
    return;
  }
  try {
    const bulk = $("#s_bulk")
      .value.split(",")
      .map(x => x.split(":").map(Number))
      .filter(([a, b]) => a > 1 && b > 0 && b < 100)
      .map(([min, off]) => ({min, off}));
    const partners = $("#s_partners")
      .value.split("\n")
      .map(l => l.split("|").map(x => x.trim()))
      .filter(p => p[0])
      .map(([name, area = "", does = ""]) => ({name, area, does}));
    await api.saveSettings({
      service: Math.round(+$("#s_service").value || 0),
      fee_s: Math.round(+$("#s_fee_s").value || 0),
      fee_m: Math.round(+$("#s_fee_m").value || 0),
      fee_l: Math.round(+$("#s_fee_l").value || 0),
      bulk,
      wholesale_min: Math.round(+$("#s_wholesale_min").value || 0),
      bag_close: $("#s_bag_close").value || null,
      bag_note: $("#s_bag_note").value.trim(),
      pay_info: $("#s_pay_info").value.trim(),
      pay_qr: qr,
      partners,
      markets
    });
    await loadSettings();
    $("#sok").textContent = "Saved. The shop uses the new settings now.";
    $("#qrok").textContent = "";
  } catch (err) {
    $("#sok").textContent = "Not saved: " + (err.message || err);
  }
});

export {loadSettings};
