// Smoke tests: open each page in a pretend browser with a pretend database and check the main things work.
// Run: npm test
import {test, before} from "node:test";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {buildForTests} from "./build-for-tests.js";
import {openPage, settle} from "./dom.js";

const at = p => fileURLToPath(new URL(p, import.meta.url));
const shop = opts => openPage(at("../index.html"), [at("./.build/shop.js")], opts);

before(buildForTests);

test("shop: shows the products from the database", async () => {
  const w = await shop();
  assert.equal(w.document.querySelectorAll("#cgrid article.pc").length, 4);
  assert.ok(w.document.querySelector("#pfail").classList.contains("hide"));
});

test("shop: says so, and can try again, when the products don't load", async () => {
  const w = await shop({mock: {failProducts: true}});
  assert.equal(w.document.querySelectorAll("#cgrid article.pc").length, 0);
  assert.ok(!w.document.querySelector("#pfail").classList.contains("hide"));
  w.__mock.failProducts = false;
  w.document.querySelector("#pretry").click();
  await settle(w);
  assert.equal(w.document.querySelectorAll("#cgrid article.pc").length, 4);
  assert.ok(w.document.querySelector("#pfail").classList.contains("hide"));
});

test("shop: an item goes in the bag and the order is placed through place_order", async () => {
  const w = await shop();
  const d = w.document;
  // item 38 has no colour or size to pick, so + puts it straight in the bag
  const card = [...d.querySelectorAll("#cgrid article.pc")].find(a => a.textContent.includes("Srichand"));
  card.querySelector("button.pqa").click();
  await settle(w);
  w.location.hash = "#estimate";
  await settle(w);
  assert.equal(d.querySelectorAll("#items .citem").length, 1);
  d.querySelector("#nm").value = "Test";
  d.querySelector("#ph").value = "0911 22 33 44";
  d.querySelector("#f").dispatchEvent(new w.Event("submit", {cancelable: true, bubbles: true}));
  await settle(w);
  const call = w.__calls.find(c => c.kind === "rpc" && c.name === "place_order");
  assert.ok(call, "place_order was called");
  assert.equal(JSON.stringify(call.args.o.items.map(i => +i.pid)), "[38]");
  assert.ok(!d.querySelector("#done").classList.contains("hide"));
});

test("shop: Track shows an order by its code", async () => {
  const w = await shop({hash: "#WIZ-TEST2"});
  assert.ok(w.__calls.some(c => c.kind === "rpc" && c.name === "track"));
  assert.match(w.document.querySelector("#v-track").textContent, /WIZ-TEST2/);
});

test("shop: Amharic changes the words on screen", async () => {
  const w = await shop({storage: {"wiz-lang": "am"}});
  assert.equal(w.document.documentElement.lang, "am");
  assert.match(w.document.querySelector("#cgrid").textContent, /ረጅም/);
});

test("seller centre: opens on sign in", async () => {
  const w = await openPage(at("../seller.html"), [at("./.build/seller.js")]);
  assert.ok(w.document.querySelector("#sc").textContent.length > 50);
  assert.ok(w.document.querySelector("#sc input[type=email], #sc input[autocomplete=email]"));
});

test("desk: asks to sign in, and opens for staff", async () => {
  const out = await openPage(at("../admin.html"), [at("./.build/desk.js")]);
  assert.ok(!out.document.querySelector("#login").classList.contains("hide"));
  assert.ok(out.document.querySelector("#app").classList.contains("hide"));
  const staff = await openPage(at("../admin.html"), [at("./.build/desk.js")], {
    mock: {staff: true, session: {user: {id: "u1"}}}
  });
  assert.ok(!staff.document.querySelector("#app").classList.contains("hide"));
});

test("shop: Place order is off while the bag is empty", async () => {
  const w = await shop({hash: "#estimate"});
  const d = w.document;
  assert.equal(d.querySelector("#send").disabled, true);
  w.location.hash = "#shop";
  await settle(w);
  [...d.querySelectorAll("#cgrid article.pc")]
    .find(a => a.textContent.includes("Srichand"))
    .querySelector("button.pqa")
    .click();
  await settle(w);
  assert.equal(d.querySelector("#send").disabled, false);
});

test("shop: an item's page explains price, delivery and returns, and whose rating it shows", async () => {
  const w = await shop({hash: "#item/1"});
  const box = w.document.querySelector("#itbox");
  assert.match(box.querySelector(".itinfo").textContent, /Price:.*Delivery:.*customs.*Returns:/s);
  assert.match(box.textContent, /Shopee rating/);
});

test("desk: staff can correct an order's payment number and save it", async () => {
  const order = {
    id: 7,
    code: "WIZ-AB23CD45",
    market: "et",
    kind: "personal",
    items: [{shop: "WIZ Market", name: "Test item", qty: 1, price: 100}],
    item_count: 1,
    estimate: 100,
    final_price: 100,
    deposit_paid: false,
    pay_ref: "FT1111",
    step: 0,
    created_at: "2026-12-24T08:00:00Z",
    name: "Made up",
    phone: "0900000000"
  };
  const w = await openPage(at("../admin.html"), [at("./.build/desk.js")], {
    mock: {staff: true, session: {user: {id: "u1"}}, orders: [order]}
  });
  const box = w.document.querySelector('details[data-c="WIZ-AB23CD45"]');
  assert.ok(box, "the order is on the desk");
  const ref = box.querySelector('[data-f="pay_ref"]');
  assert.equal(ref.value, "FT1111");
  ref.value = "FT2222";
  box.querySelector('button[data-a="save"]').click();
  await settle(w);
  const upd = w.__calls.find(c => c.table === "orders" && c.op === "update");
  assert.ok(upd, "Save updates the order");
  assert.equal(upd.value.pay_ref, "FT2222");
});
