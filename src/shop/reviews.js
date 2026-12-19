import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {FIT} from "./catalog.js";
import {L, t} from "./lang.js";
import {ALIAS, track} from "./track.js";

// Reviews. A buyer can review a delivered order. It shows on Home only after staff approve it on the desk.
const starLine = n => "★".repeat(n) + "☆".repeat(5 - n);
function revBox(d, edit) {
  const r = d.review;
  if (r && !edit)
    return `<p style="margin:0"><span class="stars" aria-label="${r.stars} ${esc(t("rvStars"))}">${starLine(r.stars)}</span> ${esc(t(r.approved ? "rvDone" : "rvWait"))}</p>${r.approved ? "" : `<button type="button" class="ghost" data-rv-edit>${esc(t("rvEdit"))}</button>`}`;
  return `<form id="rvf" data-code="${esc(d.code)}"><h2>${esc(t("rvAsk"))}</h2>
    <div class="starpick" role="radiogroup" aria-label="${esc(t("rvStars"))}">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="rvs" value="${n}"${r && r.stars === n ? " checked" : ""}><span aria-hidden="true">★</span><span class="vh">${n} ${esc(t("rvStars"))}</span></label>`).join("")}</div>
    <textarea id="rvb" maxlength="300" rows="3" aria-label="${esc(t("rvBody"))}" placeholder="${esc(t("rvBody"))}"></textarea>
    <input id="rvn" maxlength="40" autocomplete="given-name" aria-label="${esc(t("rvName"))}" placeholder="${esc(t("rvName"))}">
    <p class="err" id="rverr"></p><button class="p" type="submit">${esc(t("rvSend"))}</button></form>`;
}
document.addEventListener("submit", async e => {
  const f = e.target.closest("#rvf");
  if (!f) return;
  e.preventDefault();
  const stars = +(f.querySelector('input[name="rvs"]:checked') || {}).value || 0,
    err = f.querySelector("#rverr"),
    b = f.querySelector("button[type=submit]");
  if (!stars) {
    err.textContent = t("rvPick");
    return;
  }
  b.disabled = true;
  try {
    await api.submitReview(
      f.dataset.code,
      stars,
      f.querySelector("#rvb").value.trim(),
      f.querySelector("#rvn").value.trim()
    );
    await track(f.dataset.code);
  } catch (x) {
    err.textContent = t("fail");
    console.error(x);
    b.disabled = false;
  }
});
document.addEventListener("click", e => {
  if (e.target.closest("[data-rv-edit]") && state.lastTrack) $("#trev").innerHTML = revBox(state.lastTrack, true);
});
let revList = [];
// After delivery, the buyer can rate each shop item in the order. It shows on that item after staff approve it.
let tpItems = [];
async function loadOrderItems(code) {
  try {
    tpItems = await api.orderProducts(code);
  } catch (e) {
    console.error(e);
    tpItems = [];
  }
  if (!state.lastTrack || state.lastTrack.code !== code) return;
  drawOrderItems(code);
}
function drawOrderItems(code, edit) {
  $("#tprev").classList.toggle("hide", !tpItems.length);
  $("#tprev").innerHTML = tpItems.length
    ? `<h2>${esc(t("tprT"))}</h2><p class="small">${esc(t("tprD"))}</p>` +
      tpItems
        .map(p => {
          const r = p.review,
            nm = L(p.en || "", p.am || p.en || "");
          const top = `<div class="tpr-h"><img src="${esc(p.img || "")}" alt="" width="56" height="56" loading="lazy"><b>${esc(nm)}</b></div>`;
          if (r && edit !== p.id)
            return `<div class="tpr">${top}<p style="margin:6px 0 0"><span class="stars" aria-label="${r.stars} ${esc(t("rvStars"))}">${starLine(r.stars)}</span>${FIT[r.fit] ? ` <span class="fittag">${esc(t(FIT[r.fit]))}</span>` : ""} ${esc(t(r.approved ? "rvDone" : "rvWait"))}</p>${r.approved ? "" : `<button type="button" class="ghost" data-tpr-edit="${p.id}">${esc(t("rvEdit"))}</button>`}</div>`;
          return `<form class="tpr" data-tpr="${p.id}" data-code="${esc(code)}">${top}
      <div class="starpick" role="radiogroup" aria-label="${esc(t("rvStars"))}">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="tps${p.id}" value="${n}"${r && r.stars === n ? " checked" : ""}><span aria-hidden="true">★</span><span class="vh">${n} ${esc(t("rvStars"))}</span></label>`).join("")}</div>
      ${
        (p.sizes || []).length
          ? `<fieldset class="fitpick"><legend class="small">${esc(t("fitQ"))}</legend>${Object.keys(FIT)
              .map(
                k =>
                  `<label><input type="radio" name="tpf${p.id}" value="${k}"${r && r.fit === k ? " checked" : ""}><span>${esc(t(FIT[k]))}</span></label>`
              )
              .join("")}</fieldset>`
          : ""
      }
      <textarea maxlength="300" rows="2" aria-label="${esc(t("rvBody"))}" placeholder="${esc(t("rvBody"))}"></textarea>
      <p class="err"></p><button class="p" type="submit">${esc(t("tprSend"))}</button></form>`;
        })
        .join("")
    : "";
}
$("#tprev").addEventListener("submit", async e => {
  const f = e.target.closest("form[data-tpr]");
  if (!f) return;
  e.preventDefault();
  const id = +f.dataset.tpr,
    stars = +(f.querySelector(`input[name="tps${id}"]:checked`) || {}).value || 0,
    fit = (f.querySelector(`input[name="tpf${id}"]:checked`) || {}).value || "",
    err = f.querySelector(".err"),
    b = f.querySelector("button[type=submit]");
  if (!stars) {
    err.textContent = t("rvPick");
    return;
  }
  b.disabled = true;
  err.textContent = "";
  try {
    await api.submitProductReview(f.dataset.code, id, stars, f.querySelector("textarea").value.trim(), "", fit);
    await loadOrderItems(f.dataset.code);
  } catch (x) {
    err.textContent = t("fail");
    b.disabled = false;
    console.error(x);
  }
});
$("#tprev").addEventListener("click", e => {
  const b = e.target.closest("[data-tpr-edit]");
  if (b && state.lastTrack) drawOrderItems(state.lastTrack.code, +b.dataset.tprEdit);
});
async function loadReviews() {
  try {
    revList = await api.reviews();
  } catch (e) {
    console.error(e);
  }
  drawReviews();
}
function drawReviews() {
  const rs = revList || [];
  $("#rvrow").innerHTML = rs
    .slice(0, 12)
    .map(
      r =>
        `<figure class="rv"><div class="stars" aria-label="${r.stars} ${esc(t("rvStars"))}">${starLine(r.stars)}</div>${r.body ? `<p>${esc(r.body)}</p>` : ""}<figcaption>${esc(r.name || t("rvAnon"))}${(r.shops || []).length ? " · " + esc(r.shops.map(x => ALIAS[x] || x).join(", ")) : ""}</figcaption></figure>`
    )
    .join("");
  $("#revs").classList.toggle("hide", !rs.length);
}

export {drawReviews, loadOrderItems, loadReviews, revBox, starLine};
