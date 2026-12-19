import {state} from "./state.js";
import {api} from "../api/index.js";
import {esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {t} from "./lang.js";
import {track} from "./track.js";
import {T} from "./words.js";

// How to pay: the amount, the account details and the QR picture from the desk.
function payBox(final, estimate, code, ref) {
  const D = T[state.lang === "am" ? "am" : "en"];
  const amt = final
    ? `<p style="margin:0 0 8px"><b>${esc(D.payNow(fmt(final)))}</b></p>`
    : `<p class="small" style="margin:0 0 8px;font-size:15px">${esc(D.payWait(fmt(estimate || 0)))}</p>`;
  const has = state.settings.pay_info || state.settings.pay_qr;
  return (
    `<h3>${esc(t("payT"))}</h3>${amt}${state.settings.pay_info ? `<div style="white-space:pre-wrap;font-weight:600">${esc(state.settings.pay_info)}</div>` : ""}` +
    (state.settings.pay_qr
      ? `<img src="${esc(api.fileUrl(state.settings.pay_qr))}" alt="QR" style="width:200px;max-width:100%;background:#fff;border-radius:10px;padding:8px;margin-top:10px;display:block">`
      : "") +
    `<p class="small" style="margin:10px 0 0">${esc(has ? t("payProof") : t("payNone"))}</p>` +
    (final && code ? refBox(code, ref) : "")
  );
}
// The box where buyers type the transaction number after they pay. It goes to the order, and you check it on the desk.
function refBox(code, ref) {
  const D = T[state.lang === "am" ? "am" : "en"];
  if (ref)
    return `<div class="refok"><p style="margin:0">${esc(D.refSent(ref))}</p><button type="button" class="ghost" data-ref-edit>${esc(t("refChange"))}</button></div>`;
  return (
    `<form class="reff" data-code="${esc(code)}"><label for="refin">${esc(t("refT"))}</label>` +
    `<div class="refrow"><input id="refin" name="ref" maxlength="40" autocomplete="off" placeholder="${esc(t("refPh"))}"><button type="submit" class="p">${esc(t("refB"))}</button></div>` +
    `<p class="err" data-referr></p></form>`
  );
}
document.addEventListener("submit", async e => {
  const f = e.target.closest("form.reff");
  if (!f) return;
  e.preventDefault();
  const ref = f.ref.value.trim().replace(/\s+/g, " "),
    err = f.querySelector("[data-referr]"),
    b = f.querySelector("button");
  err.textContent = "";
  if (ref.replace(/\W/g, "").length < 6) {
    err.textContent = t("refShort");
    return;
  }
  b.disabled = true;
  try {
    await api.sendPayRef(f.dataset.code, ref);
    await track(f.dataset.code);
  } catch (x) {
    err.textContent = t("fail");
    console.error(x);
    b.disabled = false;
  }
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ref-edit]");
  if (!b || !state.lastTrack) return;
  b.closest(".refok").outerHTML = refBox(state.lastTrack.code, "");
  const i = document.querySelector("#refin");
  if (i) i.focus();
});

export {payBox};
