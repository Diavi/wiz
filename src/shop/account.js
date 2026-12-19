import {state} from "./state.js";
import {api} from "../api/index.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {L, t} from "./lang.js";
import {go} from "./router.js";
import {initials} from "./store.js";
import {mine} from "./track.js";
import {stepsFor} from "../lib/steps.js";

// ACCOUNT (the "Account" tab). Sign in with email and password, like other shopping apps.
// Signed in, a buyer sees all their orders on any phone and checkout fills in their details.
// Ordering without an account still works: codes ordered on this phone stay in the list too.
let acct = null,
  prof = null,
  accOrders = [],
  accMode = "in",
  accMsg = "";
const SITE = location.href.split("#")[0].split("?")[0];
const AE = {
  "Invalid login credentials": ["Wrong email or password.", "ኢሜይሉ ወይም የይለፍ ቃሉ ትክክል አይደለም።"],
  "User already registered": ["This email already has an account. Sign in instead.", "ይህ ኢሜይል መለያ አለው። ይግቡ።"],
  "Email not confirmed": ["Please open the link we emailed you first.", "መጀመሪያ በኢሜይል የላክንልዎትን ሊንክ ይክፈቱ።"],
  "Password should be at least 8 characters": ["Use at least 8 characters for the password.", "የይለፍ ቃሉ ቢያንስ 8 ፊደል ይሁን።"]
};
const accErr = e => {
  const m = String((e && e.message) || ""),
    k = Object.keys(AE).find(x => m.includes(x));
  if (k) return L(AE[k][0], AE[k][1]);
  if (/rate limit|too many/i.test(m))
    return L("Too many tries. Please wait a few minutes.", "ብዙ ሙከራ ሆኗል። ጥቂት ደቂቃ ይጠብቁ።");
  return L("Something went wrong. Please try again.", "ችግር ተፈጥሯል። እንደገና ይሞክሩ።");
};
const fld = (id, en, am, type, ac, val, extra) =>
  `<label for="${id}">${esc(L(en, am))}</label><input id="${id}" type="${type}" autocomplete="${ac}" value="${esc(val || "")}"${extra || ""}>`;

function drawAcc() {
  const box = $("#accbox");
  if (!box) return;
  if (accMode === "newpw") {
    box.innerHTML = `<section class="card acc"><h1>${esc(L("Choose a new password", "አዲስ የይለፍ ቃል ያስገቡ"))}</h1>
      <form id="af" novalidate>${fld("apw", "New password (8 or more characters)", "አዲስ የይለፍ ቃል (8 ወይም ከዚያ በላይ ፊደል)", "password", "new-password", "", ' minlength="8"')}
      <p class="err" id="aerr" role="alert">${esc(accMsg)}</p><button class="p go" type="submit">${esc(L("Save password", "የይለፍ ቃሉን አስቀምጥ"))}</button></form></section>`;
    return;
  }
  if (acct) {
    const nm = (prof && prof.name) || "";
    box.innerHTML = `<section class="card acc">
      <div class="sth sm"><span class="sav wiz" aria-hidden="true">${esc(initials(nm || acct.email))}</span><div class="stn"><h2>${esc(nm || L("Your account", "መለያዎ"))}</h2><span class="small">${esc(acct.email || "")}</span></div></div>
      <form id="pf" novalidate>
        <p class="small">${esc(L("We fill these in for you at checkout.", "ሲያዝዙ እነዚህን እኛ እንሞላልዎታለን።"))}</p>
        ${fld("pnm", "Name", "ስም", "text", "name", nm, ' maxlength="60"')}
        ${fld("pph", "Phone (Telegram)", "ስልክ (ቴሌግራም)", "tel", "tel", prof && prof.phone, ' maxlength="30" inputmode="tel"')}
        ${fld("pcity", "City or area", "ከተማ ወይም አካባቢ", "text", "address-level2", prof && prof.city, ' maxlength="60"')}
        <div class="acts"><button class="p" type="submit">${esc(L("Save", "አስቀምጥ"))}</button><span class="small" id="pok" role="status">${esc(accMsg)}</span></div>
      </form>
      <button type="button" class="ghost" id="aout">${esc(L("Sign out", "ውጣ"))}</button>
    </section>`;
    return;
  }
  const up = accMode === "up",
    fg = accMode === "forgot";
  box.innerHTML = `<section class="card acc">
    <h1>${esc(fg ? L("Reset your password", "የይለፍ ቃልዎን ይቀይሩ") : L("Sign in to WIZ", "ወደ WIZ ይግቡ"))}</h1>
    <p class="sub">${esc(fg ? L("We email you a link to choose a new password.", "አዲስ የይለፍ ቃል ለማስገባት ሊንክ በኢሜይል እንልክልዎታለን።") : L("See all your orders on any phone, and check out faster.", "ትዕዛዞችዎን በየትኛውም ስልክ ይመልከቱ፣ በፍጥነት ያዝዙ።"))}</p>
    ${
      fg
        ? ""
        : `<div class="amode" role="tablist" aria-label="${esc(L("Sign in or create an account", "ይግቡ ወይም መለያ ይክፈቱ"))}">${[
            ["in", L("Sign in", "ግባ")],
            ["up", L("Create account", "መለያ ክፈት")]
          ]
            .map(([k, n]) => {
              const on = (k === "up") === up;
              return `<button type="button" role="tab" id="at-${k}" data-am="${k}" aria-selected="${on}" aria-controls="af" tabindex="${on ? 0 : -1}">${esc(n)}</button>`;
            })
            .join("")}</div>`
    }
    <form id="af" novalidate${fg ? "" : ` role="tabpanel" aria-labelledby="at-${up ? "up" : "in"}"`}>
      ${up ? fld("anm", "Your name", "ስምዎ", "text", "name", "", ' maxlength="60"') : ""}
      ${fld("aem", "Email", "ኢሜይል", "email", "email", "", ' inputmode="email" autocapitalize="off"')}
      ${fg ? "" : fld("apw", up ? "Password (8 or more characters)" : "Password", up ? "የይለፍ ቃል (8 ወይም ከዚያ በላይ ፊደል)" : "የይለፍ ቃል", "password", up ? "new-password" : "current-password", "", up ? ' minlength="8"' : "")}
      <p class="err" id="aerr" role="alert">${esc(accMsg)}</p>
      <button class="p go" type="submit">${esc(fg ? L("Send the link", "ሊንኩን ላክ") : up ? L("Create account", "መለያ ክፈት") : L("Sign in", "ግባ"))}</button>
      ${up ? "" : `<button type="button" class="lnk" data-am="${fg ? "in" : "forgot"}">${esc(fg ? L("Back to sign in", "ወደ መግቢያ ተመለስ") : L("Forgot password?", "የይለፍ ቃል ረሱ?"))}</button>`}
    </form>
    <p class="note guest"><svg class="ic" aria-hidden="true"><use href="#i-info"/></svg><span><b>${esc(L("No account needed to order.", "ለማዘዝ መለያ አያስፈልግም።"))}</b> ${esc(L("Check out as a guest and follow your order with its code on Track.", "እንደ እንግዳ ያዝዙ፣ ትዕዛዝዎን በኮዱ ‘መከታተያ’ ላይ ይከታተሉ።"))}</span></p>
  </section>`;
}
// The order list: orders on the account, then codes this phone ordered or tracked.
function drawOrders() {
  if (!$("#accl")) return;
  const seen = new Set(),
    row = (c, line) =>
      `<a class="acco" href="#${esc(c)}"><span class="ici"><svg class="ic" aria-hidden="true"><use href="#i-box"/></svg></span><span><b>${esc(c)}</b><span class="small">${esc(line)}</span></span><svg class="ic" aria-hidden="true"><use href="#i-chev"/></svg></a>`;
  const rows = accOrders
    .map(o => {
      seen.add(o.code);
      const STP = stepsFor(o.market),
        st = STP[o.step] || STP[0];
      return row(
        o.code,
        [
          new Date(o.created_at).toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {
            day: "numeric",
            month: "short"
          }),
          L(st.en[0], st.am[0]),
          o.final_price ? fmt(o.final_price) + " " + t("birr") : ""
        ]
          .filter(Boolean)
          .join(" · ")
      );
    })
    .concat(
      mine()
        .filter(c => !seen.has(c))
        .map(c => row(c, t("tapTrack")))
    );
  // before sign-in the list is this phone's orders; after sign-in it is the account's orders on any phone, plus this phone's
  $("#accwhy").textContent = acct
    ? L(
        "Orders on your account show on any phone you sign in on. Orders placed on this phone as a guest are here too.",
        "በመለያዎ የታዘዙ ትዕዛዞች በገቡበት ማንኛውም ስልክ ላይ ይታያሉ። በዚህ ስልክ እንደ እንግዳ ያዘዙትም እዚህ አሉ።"
      )
    : L(
        "These are orders placed on this phone. Sign in to keep them with your account and see them on any phone.",
        "እነዚህ በዚህ ስልክ የታዘዙ ትዕዛዞች ናቸው። በመለያዎ እንዲቀመጡና በማንኛውም ስልክ እንዲያዩዋቸው ይግቡ።"
      );
  $("#accl").innerHTML = rows.length
    ? rows.join("")
    : `<div class="empty"><p>${esc(t("accNone"))}</p><div class="eacts"><a class="btn p" href="#shop">${esc(L("Start shopping", "መሸመት ይጀምሩ"))}</a><a class="btn" href="#track">${esc(L("Track an order", "ትዕዛዝ ይከታተሉ"))}</a></div></div>`;
}
async function loadAcc() {
  try {
    acct = await api.account();
  } catch (e) {
    acct = null;
  }
  prof = null;
  accOrders = [];
  if (acct) {
    try {
      [prof, accOrders] = await Promise.all([api.profile(), api.myOrders()]);
    } catch (e) {
      console.error(e);
    }
  }
  drawAcc();
  drawOrders();
  fillDetails();
}
// Checkout fields start with the account's name, phone and city (only empty fields, so nothing typed is lost).
function fillDetails() {
  if (!prof) return;
  [
    ["#nm", "name"],
    ["#ph", "phone"],
    ["#city", "city"],
    ["#wnm", "name"],
    ["#wph", "phone"],
    ["#wcity", "city"]
  ].forEach(([id, k]) => {
    const el = $(id);
    if (el && !el.value.trim() && prof[k]) el.value = prof[k];
  });
}
// After an order, the account keeps the details the buyer typed, if it had none yet.
function keepDetails(o) {
  if (!acct) return;
  const p = prof || {},
    add = {};
  if (!p.name && o.name) add.name = o.name.slice(0, 60);
  if (!p.phone && o.phone) add.phone = o.phone.slice(0, 30);
  if (!p.city && o.city) add.city = o.city.slice(0, 60);
  (Object.keys(add).length ? api.saveProfile(add) : Promise.resolve()).catch(e => console.error(e)).then(loadAcc);
}
function startAcc() {
  api.onAccount(ev => {
    if (ev === "PASSWORD_RECOVERY") {
      accMode = "newpw";
      accMsg = "";
      go("account");
    }
    if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "PASSWORD_RECOVERY") setTimeout(loadAcc, 0);
  });
  loadAcc();
}
$("#v-acc").addEventListener("click", async e => {
  const m = e.target.closest("[data-am]");
  if (m) {
    accMode = m.dataset.am;
    accMsg = "";
    drawAcc();
    const f = $("#aem") || $("#anm");
    if (f) f.focus();
    return;
  }
  if (e.target.closest("#aout")) {
    await api.signOut();
    acct = null;
    prof = null;
    accOrders = [];
    accMode = "in";
    accMsg = "";
    loadAcc();
  }
});
$("#v-acc").addEventListener("keydown", e => {
  const b = e.target.closest(".amode [role=tab]");
  if (!b || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  accMode = accMode === "up" ? "in" : "up";
  accMsg = "";
  drawAcc();
  $("#at-" + accMode).focus();
});
$("#v-acc").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button[type=submit]"),
    v = id => (($(id) && $(id).value) || "").trim();
  const err = m => {
    accMsg = m;
    const x = $("#aerr") || $("#pok");
    if (x) x.textContent = m;
  };
  if (f.id === "pf") {
    if (v("#pph") && v("#pph").replace(/\D/g, "").length < 9) {
      err(t("needPhone"));
      return;
    }
    b.disabled = true;
    try {
      await api.saveProfile({name: v("#pnm"), phone: v("#pph"), city: v("#pcity")});
      prof = {name: v("#pnm"), phone: v("#pph"), city: v("#pcity")};
      fillDetails();
      accMsg = L("Saved ✓", "ተቀምጧል ✓");
      drawAcc();
      accMsg = "";
    } catch (x) {
      err(accErr(x));
      b.disabled = false;
    }
    return;
  }
  const em = v("#aem"),
    pw = $("#apw") ? $("#apw").value : "";
  if (accMode !== "newpw" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
    err(L("Please type your email.", "ኢሜይልዎን ያስገቡ።"));
    return;
  }
  if ((accMode === "up" || accMode === "newpw") && pw.length < 8) {
    err(L("Use at least 8 characters for the password.", "የይለፍ ቃሉ ቢያንስ 8 ፊደል ይሁን።"));
    return;
  }
  if (accMode === "in" && !pw) {
    err(L("Please type your password.", "የይለፍ ቃልዎን ያስገቡ።"));
    return;
  }
  b.disabled = true;
  err("");
  try {
    if (accMode === "forgot") {
      await api.resetPassword(em, SITE);
      accMode = "in";
      accMsg = L(
        "If that email has an account, a link is on its way. Check your inbox.",
        "ኢሜይሉ መለያ ካለው ሊንኩ ይደርስዎታል። ኢሜይልዎን ይመልከቱ።"
      );
      drawAcc();
      return;
    }
    if (accMode === "newpw") {
      await api.setPassword(pw);
      accMode = "in";
      accMsg = "";
      await loadAcc();
      return;
    }
    if (accMode === "up") {
      const r = await api.signUp(em, pw, v("#anm"), SITE);
      if (r.confirm) {
        accMode = "in";
        accMsg = L(
          "Almost done: open the link we emailed you, then sign in.",
          "ሊጨርሱ ነው፦ በኢሜይል የላክንልዎትን ሊንክ ይክፈቱ፣ ከዚያ ይግቡ።"
        );
        drawAcc();
        return;
      }
    } else await api.signIn(em, pw);
    accMsg = "";
    await loadAcc();
  } catch (x) {
    err(accErr(x));
    b.disabled = false;
  }
});

export {drawAcc, drawOrders, fillDetails, keepDetails, startAcc};
