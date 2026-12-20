import {state} from "./state.js";
import {api} from "../api/index.js";
import {$} from "../lib/dom.js";
import {BACK, L, errText, list} from "./ui.js";
import {draw} from "./views.js";
import "../lib/dev-warning.js";

// SELLER CENTRE (seller.html). Someone who wants to sell on WIZ:
//   1. signs in or creates an account (the same kind of account buyers use),
//   2. applies with their shop's name, phone, city and a photo of the shop or trade licence,
//   3. waits while WIZ staff check the shop on the desk,
//   4. once approved, adds items. Every new or changed item waits for staff before buyers see it.
// The database checks every rule again (who owns what, what may change, what buyers see),
// so this page only helps people fill things in right. Nothing here can skip a staff check.

async function load() {
  try {
    state.acct = await api.account();
  } catch (e) {
    state.acct = null;
  }
  state.shop = null;
  state.items = [];
  state.orders = [];
  if (state.acct) {
    try {
      state.shop = await api.sellerMe();
    } catch (e) {
      console.error(e);
      state.note = errText(e);
    }
    if (state.shop && (state.shop.status === "approved" || state.shop.status === "paused")) {
      try {
        state.items = await api.sellerProducts();
      } catch (e) {
        console.error(e);
        state.note = errText(e);
      }
      try {
        state.orders = await api.sellerOrders();
      } catch (e) {
        console.error(e);
        state.note = errText(e);
      }
      try {
        state.counts = await api.messageCounts();
      } catch (e) {
        console.error(e);
        state.counts = {};
      }
    }
  }
  draw();
}

const fail = (e, b) => {
  const x = $("#ferr");
  if (x) x.textContent = typeof e === "string" ? e : errText(e);
  if (b) b.disabled = false;
};
const val = id => (($(id) && $(id).value) || "").trim();

$("#sc").addEventListener("click", async e => {
  const t = e.target;
  const am = t.closest("[data-am]");
  if (am) {
    state.authMode = am.dataset.am;
    draw();
    const f = $("#anm") || $("#aem");
    if (f) f.focus();
    return;
  }
  const tb = t.closest("[data-tab]");
  if (tb) {
    state.tab = tb.dataset.tab;
    state.edit = null;
    draw();
    return;
  }
  const ed = t.closest("[data-edit]");
  if (ed) {
    state.edit = ed.dataset.edit === "new" ? {} : state.items.find(p => String(p.id) === ed.dataset.edit) || {};
    state.imgUrl = "";
    draw();
    window.scrollTo(0, 0);
    return;
  }
  const sh = t.closest("[data-show]");
  if (sh) {
    sh.disabled = true;
    try {
      await api.sellerSetActive(+sh.dataset.show, sh.dataset.on === "1");
      state.items = await api.sellerProducts();
      draw();
    } catch (x) {
      sh.disabled = false;
      state.note = errText(x);
      draw();
    }
    return;
  }
  const mb = t.closest("[data-msg]");
  if (mb) {
    const code = mb.dataset.msg;
    if (state.openMsg === code) {
      state.openMsg = "";
      state.thread = null;
      draw();
      return;
    }
    state.openMsg = code;
    state.thread = null;
    try {
      state.thread = await api.orderThread(code);
    } catch (x) {
      state.note = errText(x);
    }
    draw();
    return;
  }
  const rd = t.closest("[data-ready]");
  if (rd) {
    rd.disabled = true;
    try {
      await api.sellerMarkReady(rd.dataset.ready);
      state.note = L("Marked ready ✓ WIZ will collect it.", "ዝግጁ ተብሏል ✓ WIZ ይወስደዋል።");
    } catch (x) {
      state.note = errText(x);
    }
    try {
      state.orders = await api.sellerOrders();
    } catch (x) {}
    draw();
    return;
  }
  const d = t.closest("[data-do]");
  if (!d) return;
  if (d.dataset.do === "out") {
    await api.signOut();
    state.acct = null;
    state.shop = null;
    state.authMode = "in";
    state.applying = false;
    state.edit = null;
    load();
  }
  if (d.dataset.do === "apply") {
    state.applying = true;
    state.docPath = "";
    draw();
  }
  if (d.dataset.do === "noapply") {
    state.applying = false;
    state.docPath = "";
    draw();
  }
  if (d.dataset.do === "noedit") {
    state.edit = null;
    state.imgUrl = "";
    draw();
  }
});

// Send a message on an open order
$("#sc").addEventListener(
  "submit",
  async e => {
    const f = e.target.closest("form[data-msgf]");
    if (!f) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const body = f.querySelector("textarea").value.trim(),
      b = f.querySelector("button[type=submit]"),
      code = f.dataset.msgf;
    if (!body) return;
    b.disabled = true;
    try {
      await api.postMessage(code, null, body);
      state.thread = await api.orderThread(code);
      state.counts = await api.messageCounts();
      draw();
    } catch (x) {
      f.querySelector(".err").textContent = errText(x);
      b.disabled = false;
    }
  },
  true
);

// Photos upload as soon as they are picked, so sending the form is quick.
$("#sc").addEventListener("change", async e => {
  const t = e.target;
  if (t.id !== "s_doc" && t.id !== "f_img") return;
  const file = t.files && t.files[0];
  if (!file) return;
  const ok = $(t.id === "s_doc" ? "#s_docok" : "#f_imgok");
  if (!/^image\//.test(file.type)) {
    ok.textContent = L("Please pick a photo.", "ፎቶ ይምረጡ።");
    return;
  }
  ok.textContent = L("Uploading…", "እየተጫነ ነው…");
  try {
    if (t.id === "s_doc") {
      state.docPath = await api.uploadSellerDoc(file);
      ok.textContent = L("Photo added ✓", "ፎቶው ተጨምሯል ✓");
    } else {
      keepItemForm();
      state.imgUrl = await api.uploadSellerImg(file);
      draw();
      restoreItemForm();
      $("#f_imgok").textContent = L("Photo added ✓", "ፎቶው ተጨምሯል ✓");
    }
  } catch (x) {
    ok.textContent = errText(x);
  }
});

// Redrawing the item form (to show a new photo) must not lose what the seller typed.
let typed = null;
const FORM = ["f_en", "f_am", "f_birr", "f_days", "f_cat", "f_colors", "f_sizes", "f_ws"];
const fval = el => (el.type === "checkbox" ? el.checked : el.value);
function keepItemForm() {
  typed = {};
  FORM.forEach(id => {
    const el = $("#" + id);
    if (el) typed[id] = fval(el);
  });
}
function restoreItemForm() {
  if (typed)
    FORM.forEach(id => {
      const el = $("#" + id);
      if (el && typed[id] != null) {
        if (el.type === "checkbox") el.checked = typed[id];
        else el.value = typed[id];
      }
    });
  typed = null;
}

$("#sc").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button[type=submit]");
  if (f.id === "af") return authSubmit(b);
  if (f.id === "apf") {
    const full = !state.shop || state.applying || state.shop.status === "rejected";
    const form = {
      name: full ? val("#s_name") : state.shop.name,
      phone: val("#s_phone"),
      city: val("#s_city"),
      sells: val("#s_sells"),
      about: val("#s_about"),
      doc: state.docPath || (state.shop && state.shop.doc_path) || ""
    };
    if (full && (form.name.length < 2 || form.name.length > 60))
      return fail(L("Please type your shop's name.", "የሱቅዎን ስም ያስገቡ።"));
    if (form.phone.replace(/\D/g, "").length < 9)
      return fail(L("Please type a phone number we can reach on Telegram.", "በቴሌግራም የምናገኝዎትን ስልክ ቁጥር ያስገቡ።"));
    if (full && !form.doc)
      return fail(L("Please add a photo of your shop or your trade licence.", "የሱቅዎን ወይም የንግድ ፈቃድዎን ፎቶ ያክሉ።"));
    b.disabled = true;
    try {
      state.shop = await api.sellerApply(form);
      state.applying = false;
      state.docPath = "";
      state.note = full ? L("Sent ✓ We'll check your shop.", "ተልኳል ✓ ሱቅዎን እናረጋግጣለን።") : L("Saved ✓", "ተቀምጧል ✓");
      draw();
      window.scrollTo(0, 0);
    } catch (x) {
      fail(x, b);
    }
    return;
  }
  if (f.id === "itf") {
    const p = {
      id: state.edit.id || null,
      en: val("#f_en"),
      am: val("#f_am"),
      birr: Math.round(+val("#f_birr")),
      days: Math.round(+val("#f_days")),
      cat: val("#f_cat"),
      colors: list(val("#f_colors")).slice(0, 20),
      sizes: list(val("#f_sizes")).slice(0, 20),
      wholesale: $("#f_ws").checked,
      img: state.imgUrl || state.edit.img || ""
    };
    if (p.en.length < 3)
      return fail(L("Please type the item's name (3 letters or more).", "የእቃውን ስም ያስገቡ (ቢያንስ 3 ፊደል)።"));
    if (!(p.birr >= 1 && p.birr <= 10000000)) return fail(L("Please type your price in birr.", "ዋጋዎን በብር ያስገቡ።"));
    if (!(p.days >= 1 && p.days <= 60))
      return fail(
        L(
          "Please type how many days it takes to reach the buyer (1 to 60).",
          "እቃው ገዢው ጋር ለመድረስ የሚፈጅበትን ቀን ያስገቡ (ከ1 እስከ 60)።"
        )
      );
    if (!p.img) return fail(L("Please add a photo of the item.", "የእቃውን ፎቶ ያክሉ።"));
    if ([...p.colors, ...p.sizes].some(x => x.length > 30))
      return fail(L("Keep each colour and size short (30 letters at most).", "እያንዳንዱን ቀለም እና መጠን አጭር ያድርጉ።"));
    b.disabled = true;
    try {
      await api.sellerSaveProduct(p);
      state.edit = null;
      state.imgUrl = "";
      state.items = await api.sellerProducts();
      state.note = L("Sent ✓ Buyers see it once WIZ checks it.", "ተልኳል ✓ WIZ ካረጋገጠው በኋላ ገዢዎች ያዩታል።");
      draw();
      window.scrollTo(0, 0);
    } catch (x) {
      fail(x, b);
    }
  }
});

async function authSubmit(b) {
  const em = val("#aem"),
    pw = $("#apw") ? $("#apw").value : "";
  if (state.authMode !== "newpw" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))
    return fail(L("Please type your email.", "ኢሜይልዎን ያስገቡ።"));
  if ((state.authMode === "up" || state.authMode === "newpw") && pw.length < 8)
    return fail(L("Use at least 8 characters for the password.", "የይለፍ ቃሉ ቢያንስ 8 ፊደል ይሁን።"));
  if (state.authMode === "in" && !pw) return fail(L("Please type your password.", "የይለፍ ቃልዎን ያስገቡ።"));
  b.disabled = true;
  try {
    if (state.authMode === "forgot") {
      await api.resetPassword(em, BACK);
      state.authMode = "in";
      state.note = L(
        "If that email has an account, a link is on its way. Check your inbox.",
        "ኢሜይሉ መለያ ካለው ሊንኩ ይደርስዎታል። ኢሜይልዎን ይመልከቱ።"
      );
      draw();
      return;
    }
    if (state.authMode === "newpw") {
      await api.setPassword(pw);
      state.authMode = "in";
      return load();
    }
    if (state.authMode === "up") {
      const r = await api.signUp(em, pw, val("#anm"), BACK);
      if (r && r.confirm) {
        state.authMode = "in";
        state.note = L(
          "Almost done: open the link we emailed you, then sign in here.",
          "ሊጨርሱ ነው፦ በኢሜይል የላክንልዎትን ሊንክ ይክፈቱ፣ ከዚያ እዚህ ይግቡ።"
        );
        draw();
        return;
      }
    } else await api.signIn(em, pw);
    await load();
  } catch (x) {
    fail(x, b);
  }
}

$("#lang").addEventListener("click", e => {
  const b = e.target.closest("[data-l]");
  if (!b || b.dataset.l === state.lang) return;
  if ($("#itf")) keepItemForm();
  state.lang = b.dataset.l;
  try {
    localStorage.setItem("wiz-lang", state.lang);
  } catch (x) {}
  draw();
  restoreItemForm();
});

// Links from emails (confirm sign-up, reset password) come back here with a code in the address.
// The sign-in library reads it; afterwards the address is cleaned so a refresh doesn't reuse it.
const linkErr = /(^|[#&?])error(_code)?=/.test(location.hash + location.search);
api.onAccount(ev => {
  if (ev === "PASSWORD_RECOVERY") {
    state.authMode = "newpw";
    draw();
  } else if ((ev === "SIGNED_IN" || ev === "SIGNED_OUT") && state.authMode !== "newpw") setTimeout(load, 0);
});
(async () => {
  await load();
  if (linkErr) {
    state.note = L(
      "That email link has expired or was already used. Please sign in, or ask for a new link.",
      "ያ የኢሜይል ሊንክ ጊዜው አልፏል ወይም ተጠቅመውበታል። ይግቡ፣ ወይም አዲስ ሊንክ ይጠይቁ።"
    );
    draw();
  }
  if (/access_token|error/.test(location.hash)) history.replaceState(null, "", BACK);
})();
