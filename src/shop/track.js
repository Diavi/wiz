// TRACK: an order's progress by its code, with photos, payment, reviews and messages, and the codes this phone used.
import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {drawOrders} from "./account.js";
import {abroad} from "./item.js";
import {D, L, t} from "./lang.js";
import {loadThread} from "./messages.js";
import {payBox} from "./pay.js";
import {loadOrderItems, revBox} from "./reviews.js";
import {stepsFor} from "../lib/steps.js";

// Short names for shops in old orders and reviews ("Shopee Mall" shows as Shopee).
const ALIAS = {"LazMall on Lazada": "Lazada", "Shopee Mall": "Shopee", "Amazon.ae": "Amazon", Tmall: "Taobao"};
const when = ts => {
  const d = new Date(ts);
  return isNaN(d)
    ? ""
    : d.toLocaleString(state.lang === "am" ? "am-ET" : "en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });
};
function showTrack(d) {
  state.lastTrack = d;
  if (!d) {
    $("#tinfo").innerHTML = `<p class="err">${esc(t("notFound"))}</p>`;
    $("#tbox").classList.add("hide");
    $("#tcode").classList.add("hide");
    $("#ttitle").textContent = t("trackT");
    $("#tmeta").textContent = t("trackL");
    return;
  }
  $("#tinfo").innerHTML = "";
  $("#tbox").classList.remove("hide");
  remember(d.code);
  const local = !abroad(d.market),
    STP = stepsFor(local ? "et" : d.market),
    st = STP[d.step],
    shops = [...new Set((d.items || []).map(i => ALIAS[i.shop] || i.shop))].join(", "),
    times = d.step_times || {};
  // 1. Big title and the line under it
  $("#ttitle").textContent = D()[local ? "titleL" : "titleS"][d.step] || L(st.en[0], st.am[0]);
  $("#tmeta").textContent =
    `${d.item_count || ""} ${t(d.item_count == 1 ? "item1" : "items")} · ${shops}${d.final_price ? ` · ${t("price")}: ${fmt(d.final_price)} ${t("birr")}` : ""}`;
  $("#tcode").textContent = d.code;
  $("#tcode").classList.remove("hide");
  // 2. Navy card: status, the route from the shop to the buyer, the next shipment date
  $("#tstatus").textContent = L(st.en[0], st.am[0]);
  $("#rfrom").innerHTML = local
    ? `<b>${esc(t("rShop"))}</b><span>${esc(shops)}</span>`
    : `<b>BKK</b><span>Bangkok</span>`;
  $("#rto").innerHTML = local ? `<b>${esc(t("rYou"))}</b><span></span>` : `<b>ADD</b><span>Addis Ababa</span>`;
  $("#tbagrow").classList.toggle("hide", local);
  const p = d.step / (STP.length - 1),
    pos = `calc(${p} * (100% - 30px) + 15px)`;
  $("#tbar").style.width = pos;
  $("#tplane").style.left = pos;
  const bc = state.settings.bag_close ? new Date(state.settings.bag_close + "T23:59:59") : null,
    day = x =>
      x.toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {weekday: "short", day: "numeric", month: "short"});
  if (d.step >= 3) {
    $("#tbagL").textContent = t("arrL");
    $("#tbag").textContent = times[3] ? day(new Date(times[3])) : "✓";
  } else {
    $("#tbagL").textContent = t("bagL");
    $("#tbag").textContent = bc && bc >= new Date() ? day(bc) : t("bagTbc");
  }
  $("#tnext").textContent = t(local ? "nextL" : "nextS")[d.step] || "";
  $("#tupd").textContent = d.updated_at ? `${t("upd")}: ${when(d.updated_at)}` : "";
  $("#tnote").textContent = d.note || "";
  $("#tnote").classList.toggle("hide", !d.note);
  $("#tpay").innerHTML =
    d.deposit_paid === false
      ? payBox(d.final_price, d.estimate, d.code, d.pay_ref)
      : d.deposit_paid
        ? `<p style="margin:0">${esc(t("payDone"))}</p>`
        : "";
  $("#tpay").classList.toggle("hide", d.deposit_paid == null);
  $("#tcopy").dataset.code = d.code;
  const delivered = d.step === STP.length - 1;
  $("#trev").innerHTML = delivered ? revBox(d) : "";
  $("#trev").classList.toggle("hide", !delivered);
  $("#tprev").innerHTML = "";
  $("#tprev").classList.add("hide");
  if (delivered) loadOrderItems(d.code);
  loadThread(d.code);
  // 3. Activity, newest first: the step now, then the done steps, and at the bottom where it ends (Ready in Addis)
  const last = STP.length - 1,
    order = [d.step, ...Array.from({length: d.step}, (_, k) => d.step - 1 - k)];
  if (d.step < last) order.push(last);
  $("#steps").innerHTML = order
    .map(i => {
      const s = STP[i],
        ps = d.photos.filter(p => p.step === i),
        cls = i < d.step ? "done" : i === d.step ? "now" : "up";
      const icon = cls === "done" ? "check" : cls === "now" ? "box" : "clock";
      const tm = i <= d.step && times[i] ? when(times[i]) : i === d.step + 1 ? t("next") : "";
      return `<li class="${cls}"><span class="dot"><svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg></span><div><h3>${esc(L(s.en[0], s.am[0]))}</h3><div class="when">${esc(tm)}</div><div class="small">${esc(L(s.en[1], s.am[1]))}</div>${ps.length ? `<div class="pics">${ps.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener"><img src="${esc(p.url)}" alt="" loading="lazy"></a>`).join("")}</div>` : i === d.step ? `<div class="when">${esc(t("noPhoto"))}</div>` : ""}</div></li>`;
    })
    .join("");
}
// Codes this phone ordered or tracked, so buyers find them again without writing them down.
function mine() {
  try {
    return JSON.parse(localStorage.getItem("wiz-mine")) || [];
  } catch (e) {
    return [];
  }
}
function remember(code) {
  const m = [code, ...mine().filter(c => c !== code)].slice(0, 8);
  try {
    localStorage.setItem("wiz-mine", JSON.stringify(m));
  } catch (e) {}
  renderMine();
}
function renderMine() {
  const m = mine(),
    html = m.length
      ? `<span class="small" style="align-self:center">${esc(t("mineT"))}</span>` +
        m.map(c => `<button type="button" data-code="${esc(c)}">${esc(c)}</button>`).join("")
      : "";
  $("#recent").innerHTML = html;
  $("#mine").innerHTML = m.length
    ? `<a href="#${esc(m[0])}" class="btn">${esc(L("Track my order", "ትዕዛዜን ልከታተል"))} ${esc(m[0])}</a>`
    : "";
  $("#mine").classList.toggle("hide", !m.length);
  drawOrders();
}
$("#recent").addEventListener("click", e => {
  const b = e.target.closest("button[data-code]");
  if (b) location.hash = "#" + b.dataset.code;
});
$("#tcopy").addEventListener("click", () => {
  const url = location.href.split("#")[0].split("?")[0] + "#" + $("#tcopy").dataset.code;
  navigator.clipboard.writeText(url).then(
    () => {
      $("#tcn").textContent = t("copied");
    },
    () => {
      $("#tcn").textContent = url;
    }
  );
});
async function track(code) {
  code = (code || "").trim().toUpperCase();
  if (!code) return;
  $("#code").value = code;
  try {
    showTrack(await api.track(code));
  } catch (e) {
    $("#tinfo").innerHTML = `<p class="err">${esc(t("fail"))}</p>`;
    console.error(e);
  }
}
$("#tf").addEventListener("submit", e => {
  e.preventDefault();
  const c = $("#code").value.trim().toUpperCase();
  if (!c) return;
  if (location.hash === "#" + c) track(c);
  else location.hash = "#" + c;
});

export {ALIAS, mine, remember, renderMine, showTrack, track, when};
