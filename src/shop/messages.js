import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {t} from "./lang.js";
import {when} from "./track.js";
import {TELEGRAM} from "../config.js";

// Messages about an order, between the buyer, its shops and the WIZ team. The database decides who may read and write:
// only the signed-in buyer who placed the order (plus the shop each message is with, and staff on the desk).
// Everyone else gets the Telegram line, so nobody is left without a way to ask.
let thread = null;
async function loadThread(code) {
  let acc = null,
    d = null;
  try {
    acc = await api.account();
    if (acc) d = await api.orderThread(code);
  } catch (e) {
    console.error(e);
  }
  if (!state.lastTrack || state.lastTrack.code !== code) return;
  thread = d && d.as === "buyer" ? {...d, code} : null;
  drawThread(code, acc);
}
const tgLine = code =>
  `<p class="small mtg"><a href="https://t.me/${esc(TELEGRAM)}" target="_blank" rel="noopener">${esc(t("msgTg")(code))}</a></p>`;
function msgList(msgs, me, nameOf) {
  return msgs.length
    ? `<ol class="msgs">${msgs.map(m => `<li class="${m.from === me ? "me" : ""}"><span class="mwho">${esc(nameOf(m))} · ${esc(when(m.at))}</span><p>${esc(m.body)}</p></li>`).join("")}</ol>`
    : "";
}
function drawThread(code, acc) {
  const box = $("#tmsg");
  box.classList.remove("hide");
  if (!thread) {
    box.innerHTML = `<h2>${esc(t("msgT"))}</h2>${tgLine(code)}${acc ? "" : `<p class="small">${esc(t("msgSignIn"))} <a href="#account">${esc(t("msgSignB"))}</a></p>`}`;
    return;
  }
  const shops = (thread.shops || []).filter(x => !x.house);
  const who = m => (m.from === "buyer" ? t("msgYou") : m.from === "seller" ? m.shop || "" : t("msgWiz"));
  box.innerHTML = `<div class="ch2"><h2>${esc(t("msgT"))}</h2><button type="button" class="ghost" id="mchk">${esc(t("msgCheck"))}</button></div>
    ${msgList(thread.msgs || [], "buyer", who) || `<p class="small">${esc(t("msgEmpty"))}</p>`}
    <form id="mform" class="mform">
      ${shops.length ? `<label class="small">${esc(t("msgTo"))} <select id="mto"><option value="">${esc(t("msgWiz"))}</option>${shops.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select></label>` : ""}
      <textarea id="mbody" maxlength="500" rows="2" aria-label="${esc(t("msgPh"))}" placeholder="${esc(t("msgPh"))}"></textarea>
      <p class="err" id="merr"></p><button class="p" type="submit">${esc(t("msgSend"))}</button>
      ${shops.length ? `<p class="small">${esc(t("msgHint"))}</p>` : ""}
    </form>${tgLine(code)}`;
  const l = box.querySelector(".msgs");
  if (l) l.scrollTop = l.scrollHeight;
}
$("#tmsg").addEventListener("submit", async e => {
  const f = e.target.closest("#mform");
  if (!f || !thread) return;
  e.preventDefault();
  const body = $("#mbody").value.trim(),
    b = f.querySelector("button[type=submit]"),
    to = $("#mto") ? $("#mto").value : "";
  if (!body) {
    $("#mbody").focus();
    return;
  }
  b.disabled = true;
  $("#merr").textContent = "";
  try {
    await api.postMessage(thread.code, to, body);
    await loadThread(thread.code);
    const s = $("#mto");
    if (s) s.value = to;
  } catch (x) {
    $("#merr").textContent = /Too many/.test(x && x.message) ? x.message : t("fail");
    b.disabled = false;
    console.error(x);
  }
});
$("#tmsg").addEventListener("click", e => {
  if (e.target.closest("#mchk") && state.lastTrack) loadThread(state.lastTrack.code);
});

export {loadThread};
