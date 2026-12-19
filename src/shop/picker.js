import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {addToBag, flashAdded} from "./bag.js";
import {badge, birrOne} from "./catalog.js";
import {dayLine} from "./item.js";
import {L, t} from "./lang.js";

// The colour and size chooser: a sheet over the shop. Sizes the shop had run out of are shown but can't be picked.
let pk = null;
const pkOpts = p => ({colors: p.colors || [], sizes: p.sizes || [], sold: new Set(p.soldout || [])});
const pkNeed = () => {
  const o = pkOpts(pk.p);
  return {color: o.colors.length > 0 && !pk.color, fit: o.sizes.length > 0 && !pk.fit};
};
function openPick(p, from) {
  const o = pkOpts(p),
    open = o.sizes.filter(x => !o.sold.has(x));
  pk = {
    p,
    from,
    color: o.colors.length === 1 ? o.colors[0] : "",
    fit: o.sizes.length === 1 && open.length === 1 ? open[0] : ""
  };
  $("#pki").src = p.img || "";
  $("#pkn").textContent = L(p.en || "", p.am || p.en || "");
  $("#pkb").innerHTML = p.brand ? badge() + `<span>${esc(t("brandOff")(p.brand))}</span>` : "";
  $("#pkb").classList.toggle("hide", !p.brand);
  $("#pkp").textContent = `${fmt(birrOne(p))} ${t("birr")}`;
  $("#pkd").innerHTML = dayLine(p);
  $("#pkqty").value = 1;
  $("#pkerr").textContent = "";
  $("#pkx").setAttribute("aria-label", t("pkClose"));
  renderPick();
  $("#pick").classList.remove("hide");
  document.body.classList.add("noscroll");
  setTimeout(() => ($("#pkopts button[aria-pressed=false]:not([disabled])") || $("#pkgo")).focus(), 30);
}
function renderPick() {
  const o = pkOpts(pk.p),
    need = pkNeed();
  const grp = (k, label, list, sel, sold) =>
    list.length < 1
      ? ""
      : `<fieldset class="pkg"><legend>${esc(t(label))}${sel ? `: <b>${esc(sel)}</b>` : ""}</legend><div class="pko">${list
          .map(v => {
            const out = sold && sold.has(v);
            return `<button type="button" data-k="${k}" data-v="${esc(v)}" aria-pressed="${v === sel}"${out ? " disabled" : ""}>${esc(v)}${out ? ` <small>${esc(t("pkSold"))}</small>` : ""}</button>`;
          })
          .join("")}</div></fieldset>`;
  $("#pkopts").innerHTML =
    grp("color", "pkColor", o.colors, pk.color) +
    grp("fit", "pkSize", o.sizes, pk.fit, o.sold) +
    (o.sizes.length ? `<p class="small">${esc(t(pk.p.brand ? "pkChart" : "pkChart2"))}</p>` : "");
  $("#pkgo").textContent = t(
    need.color && need.fit ? "pkPick" : need.color ? "pkPickC" : need.fit ? "pkPickS" : "catBtn2"
  );
  $("#pkgo").setAttribute("aria-disabled", need.color || need.fit);
}
function closePick() {
  if (!pk) return;
  const from = pk.from;
  pk = null;
  $("#pick").classList.add("hide");
  document.body.classList.remove("noscroll");
  if (from && document.body.contains(from)) from.focus();
}
$("#pkopts").addEventListener("click", e => {
  const b = e.target.closest("button[data-k]");
  if (!b || b.disabled || !pk) return;
  pk[b.dataset.k] = b.dataset.v;
  $("#pkerr").textContent = "";
  renderPick();
  [...$("#pkopts").querySelectorAll("button[data-k]")]
    .find(x => x.dataset.k === b.dataset.k && x.dataset.v === b.dataset.v)
    ?.focus();
});
$("#pkf").addEventListener("click", e => {
  const q = e.target.closest("[data-q]");
  if (!q) return;
  $("#pkqty").value = Math.min(99, Math.max(1, (Math.floor(+$("#pkqty").value) || 1) + +q.dataset.q));
});
$("#pkf").addEventListener("submit", e => {
  e.preventDefault();
  if (!pk) return;
  const need = pkNeed();
  if (need.color || need.fit) {
    $("#pkerr").textContent = t(need.color && need.fit ? "pkPick" : need.color ? "pkPickC" : "pkPickS");
    $("#pkopts")
      .querySelector(`button[data-k="${need.color ? "color" : "fit"}"]:not([disabled])`)
      ?.focus();
    return;
  }
  const qty = Math.min(99, Math.max(1, Math.floor(+$("#pkqty").value) || 1)),
    from = pk.from;
  if (!addToBag(pk.p, pk.color, pk.fit, qty)) return;
  closePick();
  flashAdded(from);
});
$("#pkx").addEventListener("click", closePick);
$("#pick").addEventListener("click", e => {
  if (e.target === $("#pick")) closePick();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && pk) closePick();
});

export {openPick};
