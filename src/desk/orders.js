// Orders on the desk: the list with its filter tabs, each order's card, price, payment, steps, photos and messages.
import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {SITE, orderItem} from "./shared.js";
import {STEPS, stepsFor} from "../lib/steps.js";

async function load() {
  try {
    state.orders = await api.orders();
  } catch (e) {
    $("#list").innerHTML = `<p class="err">Could not load orders. ${esc(e.message || "")}</p>`;
    return;
  }
  try {
    state.mcounts = await api.messageCounts();
  } catch (e) {
    console.error(e);
    state.mcounts = {};
  }
  for (const c of Object.keys(state.threads)) {
    try {
      state.threads[c] = await api.orderThread(c);
    } catch (e) {
      delete state.threads[c];
    }
  }
  render();
}

function render() {
  const counts = [0, 0, 0, 0, 0];
  state.orders.forEach(o => counts[o.step]++);
  const waiting = state.orders.filter(o => o.step === 0 && !o.final_price).length;
  $("#headline").textContent = waiting
    ? `${waiting} new order${waiting > 1 ? "s" : ""} to confirm`
    : `${state.orders.length} order${state.orders.length === 1 ? "" : "s"}, none waiting to confirm`;
  const ws = state.orders.filter(o => o.kind === "wholesale").length;
  const T = [["all", `All ${state.orders.length}`]].concat(
    STEPS.map((s, i) => [String(i), `${s.en[0]} ${counts[i]}`]),
    ws ? [["ws", `Wholesale ${ws}`]] : []
  );
  $("#tabs").innerHTML = T.map(
    ([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === state.tab}">${esc(l)}</button>`
  ).join("");
  const q = $("#q").value.trim().toLowerCase();
  const show = state.orders.filter(
    o =>
      (state.tab === "all" || (state.tab === "ws" ? o.kind === "wholesale" : String(o.step) === state.tab)) &&
      (!q ||
        [o.code, o.name, o.phone, o.pay_ref, ...(o.items || []).map(i => i.link)].some(v =>
          String(v || "")
            .toLowerCase()
            .includes(q)
        ))
  );
  $("#list").innerHTML = show.length
    ? show.map(card).join("")
    : `<p class="small" style="margin-top:14px">No orders here yet.</p>`;
}
$("#tabs").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b) {
    state.tab = b.dataset.k;
    render();
  }
});

function card(o) {
  const m = api.market(state.settings, o.market),
    STP = stepsFor(o.market),
    st = STP[o.step],
    d = new Date(o.created_at);
  const photos = o.photos.filter(p => p.step === o.step);
  return `<details class="panel ord" data-c="${esc(o.code)}" ${state.open.has(o.code) ? "open" : ""}>
  <summary><div><b>${esc(o.code)}</b>${o.kind === "wholesale" ? ` <span class="pill ws">Wholesale</span>` : ""} · ${esc(o.name || "No name")} · ${esc(o.item_count)} item${o.item_count == 1 ? "" : "s"}<div class="small">${d.toLocaleDateString()} · estimate ${fmt(o.estimate)} birr${o.final_price ? ` · final ${fmt(o.final_price)}` : ""}${o.deposit_paid ? " · paid" : o.pay_ref ? " · <b>paid? check number</b>" : ""}${(state.mcounts[o.code] || {}).wait ? " · <b>new message</b>" : ""}</div></div>
  <span class="pill s${o.step}">${esc(st.en[0])}</span></summary>
  <div class="kv">
    <div><span>Phone</span><a href="tel:${esc(o.phone)}">${esc(o.phone || "-")}</a> ${esc(o.phone || "")}</div>
    <div><span>City</span>${esc(o.city || "-")}</div>
    <div><span>Market</span>${esc(m.name)}</div>
  </div>
  ${o.kind === "wholesale" ? `<p class="small" style="margin:0 0 10px">Wholesale request: send this buyer a price per piece on Telegram, then put the total in Final price.</p>` : ""}
  ${o.buyer_note ? `<div class="kv"><div><span>Buyer's note</span><span style="white-space:pre-wrap">${esc(o.buyer_note)}</span></div></div>` : ""}
  <ol style="margin:0 0 16px;padding-left:22px">${(o.items || []).map(it => orderItem(o, m, it)).join("")}</ol>
  <div class="row">
    <div><label>Final price (birr)</label><input data-f="final_price" type="number" inputmode="numeric" value="${esc(o.final_price ?? "")}" placeholder="${esc(o.estimate)}"></div>
    <div><label>Note the buyer sees</label><input data-f="note" value="${esc(o.note || "")}" placeholder="e.g. Ships on Tuesday"></div>
  </div>
  ${o.final_price == null && !o.deposit_paid ? `<p class="small" style="margin:-4px 0 12px">Save a final price after you confirm it with the buyer. Only then can the buyer send their payment number on Track.</p>` : ""}
  ${o.final_price != null || o.pay_ref ? `<div class="row"><div><label>Transaction no. (buyers send it once; fix a wrong one here, then Save)</label><input data-f="pay_ref" maxlength="40" autocomplete="off" value="${esc(o.pay_ref || "")}" placeholder="None sent yet"></div></div>` : ""}
  ${o.pay_ref && !o.deposit_paid ? `<p class="small" style="margin:0 0 8px">The buyer says they paid. Find this number in your telebirr or bank app, check the amount, then press Mark paid.</p><div class="acts" style="margin:0 0 12px"><button type="button" class="p" data-a="paid">Mark paid</button></div>` : ""}
  <label class="chk"><input data-f="deposit_paid" type="checkbox" ${o.deposit_paid ? "checked" : ""}> Payment received</label>
  <div class="acts" style="margin:8px 0 18px"><button type="button" data-a="save">Save</button><span class="small" data-ok></span></div>
  <div class="stepper"><button type="button" data-a="back" ${o.step === 0 ? "disabled" : ""}>Back</button>
    <b>Step ${o.step + 1} of 5: ${esc(st.en[0])}</b>
    <button type="button" class="p" data-a="next" ${o.step === 4 ? "disabled" : ""}>${o.step === 4 ? "Finished" : "Move to " + esc(STP[o.step + 1].en[0])}</button></div>
  <p class="small" style="margin:10px 0 0">Photos for ${esc(st.en[0])}</p>
  <div class="ph">${photos.map(p => `<figure><img src="${esc(p.url)}" alt=""><button type="button" data-a="delp" data-id="${esc(p.id)}">Remove</button></figure>`).join("") || `<span class="small">None yet. Buyers see a photo at each step, so add one before you move on.</span>`}</div>
  <div class="acts"><label class="btn" style="margin:0">Add photo<input type="file" accept="image/*" data-a="photo" class="hide" multiple></label>
    <button type="button" data-a="msg">Copy update for the buyer</button><span class="small" data-ok2></span></div>
  ${msgBox(o)}
</details>`;
}

// Messages on an order. Only buyers who ordered while signed in can read them on Track.
// A message to "the buyer only" stays between the buyer and WIZ; a message with a shop also shows to that shop.
function msgBox(o) {
  if (!o.user_id)
    return `<p class="small" style="margin:14px 0 0">Messages: this buyer ordered without an account, so they can't read messages on the site. Reach them on Telegram or by phone.</p>`;
  const c = state.mcounts[o.code] || {},
    th = state.threads[o.code];
  const head = `<div class="acts" style="margin-top:14px"><button type="button" data-a="msgs">${th ? "Hide messages" : "Messages"}${c.n ? ` (${c.n})` : ""}</button>${c.wait ? ' <b class="small">The buyer wrote last</b>' : ""}</div>`;
  if (!th) return head;
  const shops = (th.shops || []).filter(x => !x.house);
  const who = m => (m.from === "buyer" ? "Buyer" : m.from === "seller" ? m.shop || "Shop" : "WIZ team");
  const ms = th.msgs || [];
  return (
    head +
    (ms.length
      ? `<ol class="msgs">${ms.map(m => `<li class="${m.from === "staff" ? "me" : ""}"><span class="mwho">${esc(who(m))}${m.from !== "seller" && m.shop ? ` · with ${esc(m.shop)}` : ""} · ${esc(new Date(m.at).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}</span><p>${esc(m.body)}</p></li>`).join("")}</ol>`
      : `<p class="small">No messages yet.</p>`) +
    `<div class="mform">${shops.length ? `<label class="small">Send to <select data-mto><option value="">The buyer only</option>${shops.map(x => `<option value="${esc(x.id)}">The buyer and ${esc(x.name)}</option>`).join("")}</select></label>` : ""}
      <textarea data-mbody maxlength="500" rows="2" placeholder="Type a message"></textarea>
      <div class="acts"><button type="button" class="p" data-a="msend">Send</button></div></div>`
  );
}

function upd(o) {
  // orders from shops in Ethiopia use the step names without shipping from abroad
  const st = stepsFor(o.market)[o.step],
    link = `${SITE}#${o.code}`;
  return (
    `WIZ ${o.code}: ${st.en[0]}. ${st.en[1]}.${o.final_price ? ` Price: ${fmt(o.final_price)} birr.` : ""}${o.note ? ` ${o.note}` : ""}\n` +
    `WIZ ${o.code}፦ ${st.am[0]}። ${st.am[1]}።${o.final_price ? ` ዋጋ፦ ${fmt(o.final_price)} ብር።` : ""}\n` +
    `Track / ይከታተሉ: ${link}`
  );
}

$("#list").addEventListener(
  "toggle",
  e => {
    const d = e.target.closest("details");
    if (!d) return;
    d.open ? state.open.add(d.dataset.c) : state.open.delete(d.dataset.c);
  },
  true
);
$("#list").addEventListener("click", async e => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const box = b.closest("details"),
    code = box.dataset.c,
    o = state.orders.find(x => x.code === code),
    a = b.dataset.a;
  b.disabled = true;
  try {
    if (a === "save") {
      const fp = box.querySelector('[data-f="final_price"]').value;
      const patch = {
        final_price: fp === "" ? null : Math.round(+fp),
        note: box.querySelector('[data-f="note"]').value.trim(),
        deposit_paid: box.querySelector('[data-f="deposit_paid"]').checked
      };
      // Buyers can send the payment number only once (the database refuses a second), so staff correct it here.
      // Only send it when staff changed it, and as text: the column never holds "null" (empty means none sent).
      const ref = box.querySelector('[data-f="pay_ref"]');
      if (ref) {
        const v = ref.value.trim().replace(/\s+/g, " ");
        if (v !== (o.pay_ref || "")) patch.pay_ref = v;
      }
      await api.updateOrder(code, patch);
      await load();
      return;
    }
    if (a === "paid") {
      await api.updateOrder(code, {deposit_paid: true});
      await load();
      return;
    }
    if (a === "next" || a === "back") {
      await api.updateOrder(code, {step: o.step + (a === "next" ? 1 : -1)});
      await load();
      return;
    }
    if (a === "delp") {
      const p = o.photos.find(x => String(x.id) === b.dataset.id);
      if (p) await api.deletePhoto(p);
      await load();
      return;
    }
    if (a === "msgs") {
      if (state.threads[code]) delete state.threads[code];
      else state.threads[code] = await api.orderThread(code);
      render();
      return;
    }
    if (a === "msend") {
      const body = box.querySelector("[data-mbody]").value.trim();
      if (!body) {
        b.disabled = false;
        return;
      }
      const to = box.querySelector("[data-mto]") ? box.querySelector("[data-mto]").value : "";
      await api.postMessage(code, to || null, body);
      state.threads[code] = await api.orderThread(code);
      state.mcounts = await api.messageCounts();
      render();
      return;
    }
    if (a === "msg") {
      await navigator.clipboard.writeText(upd(o)).then(
        () => {
          box.querySelector("[data-ok2]").textContent = "Copied. Paste it to the buyer on Telegram.";
        },
        () => {
          box.querySelector("[data-ok2]").textContent = upd(o);
        }
      );
    }
  } catch (err) {
    alertBox(box, err);
  }
  b.disabled = false;
});
$("#list").addEventListener("change", async e => {
  const inp = e.target.closest('input[data-a="photo"]');
  if (!inp || !inp.files.length) return;
  const box = inp.closest("details"),
    code = box.dataset.c,
    o = state.orders.find(x => x.code === code);
  box.querySelector("[data-ok2]").textContent = "Uploading…";
  try {
    for (const f of inp.files) await api.addPhoto(code, o.step, f);
    await load();
  } catch (err) {
    alertBox(box, err);
  }
});
function alertBox(box, err) {
  const s = box.querySelector("[data-ok2]") || box.querySelector("[data-ok]");
  if (s) s.textContent = "Something went wrong: " + (err.message || err);
  console.error(err);
}

export {load, render};
