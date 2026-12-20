// THE STAFF DESK (admin.html). Opens only for accounts on the staff list; then loads orders, items, reviews and sellers.
import {api} from "../api/index.js";
import {$} from "../lib/dom.js";
import {load} from "./orders.js";
import {loadProducts} from "./products.js";
import {loadReviews} from "./reviews.js";
import {loadSellers} from "./sellers.js";
import {loadSettings} from "./settings.js";
import "../lib/dev-warning.js";

async function start() {
  const u = await api.account().catch(() => null);
  // Being signed in is not enough: buyers and sellers have accounts too. Only accounts on the staff list (the admins table) open the desk.
  const staff = u ? await api.isStaff().catch(() => false) : false;
  $("#login").classList.toggle("hide", !!u);
  $("#nostaff").classList.toggle("hide", !u || staff);
  $("#app").classList.toggle("hide", !staff);
  $("#out").classList.toggle("hide", !u);
  if (staff) {
    await loadSettings();
    await load();
    await loadProducts();
    await loadReviews();
    await loadSellers();
  }
}
$("#lf").addEventListener("submit", async e => {
  e.preventDefault();
  $("#lerr").textContent = "";
  try {
    await api.signIn($("#em").value.trim(), $("#pw").value);
    $("#pw").value = "";
    start();
  } catch (err) {
    $("#lerr").textContent = "Wrong email or password.";
  }
});
$("#out").addEventListener("click", async () => {
  await api.signOut();
  start();
});
$("#out2").addEventListener("click", async () => {
  await api.signOut();
  start();
});

$("#reload").addEventListener("click", () => {
  load();
  loadProducts();
  loadReviews();
  loadSellers();
});
start();
