// Home: when items from abroad arrive (next shipment), and photos of real delivered orders.
import {state} from "./state.js";
import {$, esc} from "../lib/dom.js";
import {bagWhen} from "./bag.js";
import {renderCat} from "./catalog.js";
import {L, t} from "./lang.js";
import {T} from "./words.js";
import {DELIVERY_DAYS, PROOF} from "../config.js";

function renderInfo() {
  // When it arrives: the next shipment date (from the desk) and the days to Addis (from src/config.js). Shown on Shop and in the bag.
  const bc = state.settings.bag_close ? new Date(state.settings.bag_close + "T23:59:59") : null,
    D2 = T[state.lang === "am" ? "am" : "en"];
  const days = DELIVERY_DAYS;
  const lines = [];
  if (bc && bc >= new Date())
    lines.push(
      `<b>${esc(t("bag"))} ${esc(bc.toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {weekday: "long", day: "numeric", month: "long"}))}.</b>`
    );
  if (days.length === 2) lines.push(`<span>${esc(D2.days(days[0], days[1]))}</span>`);
  if (lines.length && state.settings.bag_note) lines.push(`<span>${esc(state.settings.bag_note)}</span>`);
  const wh = lines.length
    ? `<span class="ici"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg></span><div><h3>${esc(t("whenT"))}</h3>${lines.join("")}</div>`
    : "";
  ["#bag", "#bag2"].forEach(id => {
    $(id).innerHTML = wh;
    $(id).classList.toggle("hide", !wh);
  });
  bagWhen();
  // Real orders, delivered: photos and buyer words from src/config.js (PROOF)
  const proof = PROOF.filter(p => p && p.img);
  $("#prow").innerHTML = proof
    .map(
      p =>
        `<figure><img src="${esc(p.img)}" alt="" loading="lazy" width="160" height="160"><figcaption>${esc(L(p.en || "", p.am || p.en || ""))}</figcaption></figure>`
    )
    .join("");
  $("#proof").classList.toggle("hide", !proof.length);
  renderCat();
}

export {renderInfo};
