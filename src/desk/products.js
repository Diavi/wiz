import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmtN} from "./shared.js";

// Products: the items buyers see in the shop. Add, change, hide or show them here.
let prods = [],
  stores = [],
  pedit = null,
  pimg = "";
const list = v =>
  String(v || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);
const catName = {
  dress: "Dresses",
  set: "Sets",
  sleep: "Sleepwear",
  beauty: "Beauty",
  bag: "Bags",
  shoes: "Shoes",
  sport: "Sport",
  other: "Other"
};
async function loadProducts() {
  try {
    [stores, prods] = await Promise.all([api.sellers(), api.allProducts()]);
  } catch (e) {
    $("#plist").innerHTML = `<p class="err">Could not load products. ${esc(e.message || "")}</p>`;
    return;
  }
  renderProducts();
}
function renderProducts() {
  const on = prods.filter(p => p.active !== false && (!p.review || p.review === "approved")).length;
  $("#pdhead").textContent = `Products: ${on} in the shop` + (prods.length > on ? `, ${prods.length - on} hidden` : "");
  const q = $("#pq").value.trim().toLowerCase();
  const show = prods.filter(
    p =>
      !q ||
      [p.en, p.am, p.brand, p.store, p.shop, storeOf(p).name].some(v =>
        String(v || "")
          .toLowerCase()
          .includes(q)
      )
  );
  $("#plist").innerHTML = show.length
    ? show
        .map(
          p => `<div class="prow${p.active === false ? " off" : ""}">
    <img src="${esc(p.img || "")}" alt="" loading="lazy">
    <div><b>${esc(p.en)}</b><div class="small">${+p.birr ? `${fmtN(p.birr)} birr` : "<b>No birr price</b>"}${+p.days ? ` · about ${esc(p.days)} days` : ""} · ${esc(catName[p.cat] || p.cat || "")} · ${esc(storeOf(p).name || "No store")}${p.active === false ? " · <b>Hidden</b>" : ""}${p.review === "pending" ? " · <b>Waiting for your check (see Sellers)</b>" : p.review === "rejected" ? " · <b>Turned down</b>" : ""}</div></div>
    <div class="acts"><button type="button" data-pe="${p.id}">Edit</button><button type="button" data-pv="${p.id}">${p.active === false ? "Show" : "Hide"}</button></div>
  </div>`
        )
        .join("")
    : `<p class="small">No products here.</p>`;
}
$("#pq").addEventListener("input", renderProducts);
const storeOf = p => stores.find(s => s.id === p.seller_id) || {};
function fillStores(sel) {
  $("#p_seller").innerHTML =
    stores
      .map(
        s =>
          `<option value="${esc(s.id)}">${esc(s.kind === "house" ? s.name + " (not an official store)" : s.name)}</option>`
      )
      .join("") + `<option value="new">New official store…</option>`;
  $("#p_seller").value = sel || (stores.find(s => s.kind === "house") || {}).id || "";
  $("#p_newst").classList.toggle("hide", $("#p_seller").value !== "new");
}
$("#p_seller").addEventListener("change", () => {
  $("#p_newst").classList.toggle("hide", $("#p_seller").value !== "new");
  if ($("#p_seller").value === "new") $("#p_brand").focus();
});
function showPimg() {
  $("#p_imgprev").src = pimg;
  $("#p_imgprev").classList.toggle("hide", !pimg);
}
function openForm(p) {
  pedit = p || null;
  pimg = p ? p.img || "" : "";
  $("#pfh").textContent = p ? "Change product" : "Add product";
  const v = (k, x) => {
    $("#p_" + k).value = x ?? "";
  };
  v("en", p?.en);
  v("am", p?.am);
  v("price", p?.price || "");
  v("birr", p?.birr);
  v("days", p?.days || (p ? "" : 14));
  v("cat", p?.cat || "dress");
  v("shop", p ? p.shop : "Shopee");
  v("store", p?.store);
  v("brand", "");
  v("link", p?.link);
  fillStores(p?.seller_id);
  v("rating", p?.rating);
  v("reviews", p?.reviews || "");
  v("sold", p?.sold);
  v("addis", p?.addis);
  v("colors", (p?.colors || []).join(", "));
  v("sizes", (p?.sizes || []).join(", "));
  v("soldout", (p?.soldout || []).join(", "));
  v("checked", p?.checked || new Date().toISOString().slice(0, 10));
  v("sort", p ? p.sort : Math.max(0, ...prods.map(x => +x.sort || 0)) + 10);
  $("#p_photos").checked = !!p?.photos;
  $("#p_active").checked = p ? p.active !== false : true;
  $("#perr").textContent = "";
  $("#p_imgok").textContent = "";
  showPimg();
  $("#pf").classList.remove("hide");
  $("#p_en").focus();
  $("#pf").scrollIntoView({block: "start"});
}
$("#padd").addEventListener("click", () => openForm(null));
$("#pcancel").addEventListener("click", () => {
  $("#pf").classList.add("hide");
  pedit = null;
});
$("#plist").addEventListener("click", async e => {
  const ed = e.target.closest("[data-pe]");
  if (ed) {
    openForm(prods.find(p => String(p.id) === ed.dataset.pe));
    return;
  }
  const b = e.target.closest("[data-pv]");
  if (!b) return;
  const p = prods.find(x => String(x.id) === b.dataset.pv);
  if (!p) return;
  b.disabled = true;
  try {
    await api.saveProduct({id: p.id, active: p.active === false});
    await loadProducts();
  } catch (x) {
    b.disabled = false;
    b.insertAdjacentHTML("afterend", ` <span class="err">${esc(x.message || "Failed")}</span>`);
  }
});
$("#p_img").addEventListener("change", async e => {
  const f = e.target.files[0];
  if (!f) return;
  $("#p_imgok").textContent = "Uploading…";
  try {
    pimg = await api.uploadProductImg(f);
    showPimg();
    $("#p_imgok").textContent = "Uploaded. Press Save product.";
  } catch (err) {
    $("#p_imgok").textContent = "Not uploaded: " + (err.message || err);
  }
  e.target.value = "";
});
$("#pf").addEventListener("submit", async e => {
  e.preventDefault();
  const g = k => $("#p_" + k).value.trim(),
    n = k => (g(k) === "" ? null : +g(k));
  const link = g("link");
  const sid = g("seller");
  const row = {
    en: g("en"),
    am: g("am"),
    price: n("price") || 0,
    birr: Math.round(n("birr") || 0),
    days: Math.round(n("days") || 0),
    cat: g("cat"),
    shop: g("shop"),
    store: g("store"),
    link,
    rating: n("rating"),
    reviews: Math.round(n("reviews") || 0),
    sold: n("sold") == null ? null : Math.round(n("sold")),
    addis: n("addis") == null ? null : Math.round(n("addis")),
    colors: list(g("colors")),
    sizes: list(g("sizes")),
    soldout: list(g("soldout")),
    checked: g("checked") || null,
    sort: Math.round(n("sort") || 0),
    photos: $("#p_photos").checked,
    active: $("#p_active").checked,
    img: pimg
  };
  const bad = !row.en
    ? "Add a name in English."
    : !(row.birr >= 1 && row.birr <= 10000000)
      ? "Add the price in birr."
      : !(row.days >= 1 && row.days <= 60)
        ? "Add the days to reach the buyer (1 to 60)."
        : link && !/^https:\/\//i.test(link)
          ? "The link must start with https://"
          : row.rating != null && (row.rating < 0 || row.rating > 5)
            ? "Stars go from 0 to 5."
            : row.active && !row.img
              ? "Upload a photo, or untick Show in the shop."
              : !sid
                ? "Pick a store."
                : sid === "new" && !g("brand")
                  ? "Add the brand name for the new store."
                  : "";
  if (bad) {
    $("#perr").textContent = bad;
    return;
  }
  $("#psave").disabled = true;
  $("#perr").textContent = "";
  try {
    // the store decides the badge: items in a brand's official store carry its brand name, the rest carry none
    const st = sid === "new" ? await api.addStore(g("brand"), row.shop) : stores.find(s => s.id === sid);
    if (sid === "new") {
      stores.push(st);
      fillStores(st.id);
    }
    if (!pedit) row.size = "s";
    row.seller_id = st.id;
    row.brand = st.kind === "official" ? st.brand : "";
    await api.saveProduct(pedit ? {...row, id: pedit.id} : row);
    $("#pf").classList.add("hide");
    pedit = null;
    await loadProducts();
  } catch (err) {
    $("#perr").textContent = "Not saved: " + (err.message || err);
  }
  $("#psave").disabled = false;
});

export {catName, loadProducts};
