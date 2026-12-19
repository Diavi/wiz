// Words, lists and small building blocks the Seller Centre's screens share.
import {state} from "./state.js";
import {esc} from "../lib/dom.js";

const BACK = location.href.split("#")[0].split("?")[0];
try {
  state.lang = localStorage.getItem("wiz-lang") || "en";
} catch (e) {}
const L = (en, am) => (state.lang === "am" ? am : en);

const CATS = [
  ["dress", "Dresses", "ቀሚሶች"],
  ["set", "Sets", "ሙሉ ልብሶች"],
  ["sleep", "Sleepwear", "የእንቅልፍ ልብስ"],
  ["beauty", "Beauty", "ውበት"],
  ["bag", "Bags", "ቦርሳዎች"],
  ["shoes", "Shoes", "ጫማዎች"],
  ["sport", "Sport", "ስፖርት"],
  ["other", "Other", "ሌላ"]
];

// Messages from the database and sign-in, in both languages.
const ERR = {
  "Invalid login credentials": ["Wrong email or password.", "ኢሜይሉ ወይም የይለፍ ቃሉ ትክክል አይደለም።"],
  "User already registered": ["This email already has an account. Sign in instead.", "ይህ ኢሜይል መለያ አለው። ይግቡ።"],
  "Email not confirmed": ["Please open the link we emailed you first.", "መጀመሪያ በኢሜይል የላክንልዎትን ሊንክ ይክፈቱ።"],
  "Password should be at least 8 characters": [
    "Use at least 8 characters for the password.",
    "የይለፍ ቃሉ ቢያንስ 8 ፊደል ይሁን።"
  ],
  "Please sign in first": ["Please sign in first.", "መጀመሪያ ይግቡ።"],
  "Please check the phone number": ["Please check the phone number.", "ስልክ ቁጥሩን ያረጋግጡ።"],
  "Some text is too long": ["Some text is too long. Please make it shorter.", "አንዳንድ ጽሁፍ ረጅም ነው። ያሳጥሩት።"],
  "Shop name: 2 to 60 letters": ["The shop name needs 2 to 60 letters.", "የሱቁ ስም ከ2 እስከ 60 ፊደል ይሁን።"],
  "Shop names cannot say official": [
    "Shop names can't use the word \"official\". Only brands' own stores use it.",
    'የሱቅ ስም "official" የሚል ቃል መያዝ አይችልም።'
  ],
  "Please add a photo of your shop or trade licence": [
    "Please add a photo of your shop or your trade licence.",
    "የሱቅዎን ወይም የንግድ ፈቃድዎን ፎቶ ያክሉ።"
  ],
  "Apply to sell first": ["Please apply to sell first.", "መጀመሪያ ለመሸጥ ያመልክቱ።"],
  "You can add items once your shop is approved": [
    "You can add items once we approve your shop.",
    "ሱቅዎ ሲፈቀድ እቃ ማከል ይችላሉ።"
  ],
  "Item name: 3 to 120 letters": ["The item name needs 3 to 120 letters.", "የእቃው ስም ከ3 እስከ 120 ፊደል ይሁን።"],
  "Please check the price": ["Please check the price.", "ዋጋውን ያረጋግጡ።"],
  "Please pick a category": ["Please pick a category.", "ምድብ ይምረጡ።"],
  "Please add a photo of the item": ["Please add a photo of the item.", "የእቃውን ፎቶ ያክሉ።"],
  "Please check the colours and sizes": [
    "Please check the colours and sizes (up to 20 each, short names).",
    "ቀለሞቹን እና መጠኖቹን ያረጋግጡ።"
  ],
  "You have the most items allowed for now": [
    "Your shop has the most items allowed for now (300).",
    "ሱቅዎ ለጊዜው የሚፈቀደውን ያህል እቃ (300) ይዟል።"
  ],
  "Item not found": ["We couldn't find that item. Please reload the page.", "እቃው አልተገኘም። ገጹን እንደገና ይክፈቱ።"],
  "This order is not paid yet, or it is already marked ready": [
    "This order isn't paid yet, or it's already marked ready. Please reload the page.",
    "ይህ ትዕዛዝ ገና አልተከፈለም፣ ወይም ዝግጁ ተብሏል። ገጹን እንደገና ይክፈቱ።"
  ],
  "Please sign in to your Seller Centre": ["Please sign in to your Seller Centre.", "ወደ ሻጭ ማዕከልዎ ይግቡ።"],
  "Could not read photo": ["We couldn't read that photo. Please try another one.", "ፎቶውን ማንበብ አልተቻለም። ሌላ ይሞክሩ።"]
};
const errText = e => {
  const m = String((e && e.message) || ""),
    k = Object.keys(ERR).find(x => m.includes(x));
  if (k) return L(ERR[k][0], ERR[k][1]);
  if (/rate limit|too many/i.test(m))
    return L("Too many tries. Please wait a few minutes.", "ብዙ ሙከራ ሆኗል። ጥቂት ደቂቃ ይጠብቁ።");
  if (/fetch|network/i.test(m))
    return L("No connection. Check your internet and try again.", "ግንኙነት የለም። ኢንተርኔትዎን አይተው እንደገና ይሞክሩ።");
  return L("Something went wrong. Please try again.", "ችግር ተፈጥሯል። እንደገና ይሞክሩ።");
};

// Small builders for the page.
const fld = (id, en, am, val, extra, type) =>
  `<label for="${id}">${esc(L(en, am))}</label><input id="${id}" type="${type || "text"}" value="${esc(val || "")}"${extra || ""}>`;
const area = (id, en, am, val, max) =>
  `<label for="${id}">${esc(L(en, am))}</label><textarea id="${id}" rows="3" maxlength="${max}">${esc(val || "")}</textarea>`;
const pick = (id, en, am, list, val) =>
  `<label for="${id}">${esc(L(en, am))}</label><select id="${id}">${list.map(([v, e, a]) => `<option value="${v}"${v === val ? " selected" : ""}>${esc(L(e, a))}</option>`).join("")}</select>`;
const initials = s =>
  String(s || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0] || "")
    .join("")
    .toUpperCase() || "S";
const list = s =>
  String(s || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);
const okMsg = () => (state.note ? `<p class="small sc-ok" role="status">${esc(state.note)}</p>` : "");
const RULES = () => `<ul class="sc-rules">
  <li>${esc(L("Real items only. No fakes or copies of brands.", "እውነተኛ እቃዎች ብቻ። የተመሰሉ ወይም የተቀዱ የብራንድ እቃዎች አይፈቀዱም።"))}</li>
  <li>${esc(L("No batteries or power banks, and no liquids over 100 ml.", "ባትሪ ወይም ፓወር ባንክ፣ እና ከ100 ሚሊ በላይ ፈሳሽ አይፈቀድም።"))}</li>
  <li>${esc(L("Clear photos of the item itself, and the price you really sell at.", "የእቃውን ግልጽ ፎቶ፣ እና በእውነት የሚሸጡበትን ዋጋ ያስገቡ።"))}</li>
</ul>`;

export {BACK, CATS, L, RULES, area, errText, fld, initials, list, okMsg, pick};
