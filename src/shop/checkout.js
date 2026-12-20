// Checkout: placing the order in the bag, and what the buyer sees once it is placed.
import {state} from "./state.js";
import {api} from "../api/index.js";
import {$} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {fillDetails, keepDetails} from "./account.js";
import {calc, renderItems} from "./bag.js";
import {L, t} from "./lang.js";
import {payBox} from "./pay.js";
import {remember} from "./track.js";
import {TELEGRAM} from "../config.js";

$("#f").addEventListener("submit", async e => {
  e.preventDefault();
  $("#ferr").textContent = "";
  const r = calc(),
    phone = $("#ph").value.trim();
  // Each item carries its name and its seller's birr price; colour and size go in the note the desk shows (always in English for staff).
  // What the bag shows. The order itself sends only which item, colour, size and how many:
  // the database looks up each item's shop and birr price, so a price can't be changed on the phone.
  const clean = state.bag.map(it => ({
    pid: it.pid,
    name: it.name || "",
    price: +it.birr || 0,
    qty: Math.max(1, Math.floor(+it.qty || 1)),
    color: it.color || "",
    fit: it.fit || "",
    note: [it.color && `Colour: ${it.color}`, it.fit && `Size: ${it.fit}`].filter(Boolean).join(" · ")
  }));
  if (!clean.length || clean.some(it => !it.pid || !it.price)) {
    $("#ferr").textContent = t("needItem");
    return;
  }
  if (phone.replace(/\D/g, "").length < 9) {
    $("#ferr").textContent = t("needPhone");
    return;
  }
  const b = $("#send"),
    bt = b.querySelector("span");
  b.disabled = true;
  b.dataset.busy = "1"; // while sending, the bag total doesn't switch the button back on
  bt.textContent = t("sending");
  try {
    const o = {
      items: clean.map(it => ({pid: it.pid, qty: it.qty, color: it.color, fit: it.fit})),
      name: $("#nm").value.trim(),
      phone,
      city: $("#city").value.trim()
    };
    const code = await api.createOrder(o);
    const site = location.href.split("#")[0].split("?")[0];
    $("#dcode").textContent = code;
    // Each item with its colour, size and price
    const lines = clean
      .map(
        (it, i) => `${i + 1}. ${it.name} × ${it.qty} · ${fmt(it.price)} ${t("birr")}${it.note ? ` · ${it.note}` : ""}`
      )
      .join("\n");
    $("#dmsg").textContent =
      `WIZ order ${code} (${r.n} ${t(r.n == 1 ? "item1" : "items")})\n${lines}\n${L("Total", "ጠቅላላ")}: ${fmt(r.total)} ${t("birr")}\n${o.name || "-"} · ${phone}\n${L("Track", "ይከታተሉ")}: ${site}#${code}`;
    $("#tglink").href = "https://t.me/" + encodeURIComponent(TELEGRAM);
    $("#dtrack").href = "#" + code;
    $("#payinfo").innerHTML = payBox(null, r.total);
    $("#payinfo").classList.remove("hide");
    $("#done").classList.remove("hide");
    scrollTo(0, 0);
    remember(code);
    keepDetails(o);
    state.bag = [];
    $("#nm").value = "";
    $("#ph").value = "";
    renderItems();
    calc();
    fillDetails();
  } catch (err) {
    $("#ferr").textContent = orderErr(err);
    console.error(err);
  }
  delete b.dataset.busy;
  b.disabled = !state.bag.length;
  bt.textContent = t("send");
});
// When the shop turns an order down (an item was taken off, a size sold out), say why instead of "please try again".
function orderErr(err) {
  const m = String((err && err.message) || "");
  if (/no longer in the shop/.test(m)) return t("goneItem");
  if (/^Please pick a (colour|size) for /.test(m) || /is not sold wholesale$/.test(m)) return m;
  return t("fail");
}
$("#cp").addEventListener("click", () => {
  navigator.clipboard.writeText($("#dmsg").textContent).then(
    () => {
      $("#cpn").textContent = t("copied");
    },
    () => {
      $("#cpn").textContent = t("copyFail");
    }
  );
});

export {orderErr};
