// The Seller Centre's screens: sign in, apply, waiting, the shop with its items, orders and details.
import {state} from "./state.js";
import {$, esc} from "../lib/dom.js";
import {fmt} from "../lib/format.js";
import {CATS, L, RULES, area, fld, initials, okMsg, pick} from "./ui.js";
import {TELEGRAM} from "../config.js";
import {STEPS} from "../lib/steps.js";

function draw() {
  document.documentElement.lang = state.lang === "am" ? "am" : "en";
  document
    .querySelectorAll("#lang [data-l]")
    .forEach(b => b.setAttribute("aria-pressed", String(b.dataset.l === state.lang)));
  $("#role").textContent = L(
    "For shops selling on WIZ: apply, add your items with your own birr price, and see your own orders.",
    "በWIZ ለሚሸጡ ሱቆች፦ ያመልክቱ፣ እቃዎችዎን በራስዎ የብር ዋጋ ያስገቡ፣ የራስዎን ትዕዛዞች ይመልከቱ።"
  );
  $("#toshop").textContent = L("Back to the shop", "ወደ ሱቁ ተመለስ");
  $("#toterms").textContent = L("Terms and privacy", "ውሎች እና ግላዊነት");
  const box = $("#sc");
  if (state.authMode === "newpw") box.innerHTML = newPw();
  else if (!state.acct) box.innerHTML = intro() + signIn();
  else if (!state.shop || state.applying || state.shop.status === "rejected") box.innerHTML = apply();
  else if (state.shop.status === "pending") box.innerHTML = pending();
  else box.innerHTML = myShop();
  if (state.acct && state.authMode !== "newpw")
    box.insertAdjacentHTML(
      "beforeend",
      `<p class="small sc-who">${esc(L("Signed in as", "የገቡት በ"))} ${esc(state.acct.email || "")} · <button type="button" class="lnk" data-do="out">${esc(L("Sign out", "ውጣ"))}</button></p>`
    );
  state.note = "";
}

// Before sign-in: what selling on WIZ means, in three steps.
function intro() {
  return `<section class="card sc-hero">
    <h1>${esc(L("Sell on WIZ", "በWIZ ይሽጡ"))}</h1>
    <p class="sub">${esc(L("Open your shop on WIZ and reach buyers in Ethiopia. Buyers pay in birr; WIZ brings the items to Addis.", "ሱቅዎን በWIZ ይክፈቱ፣ በኢትዮጵያ ያሉ ገዢዎችን ያግኙ። ገዢዎች በብር ይከፍላሉ፤ WIZ እቃዎቹን አዲስ አበባ ያደርሳል።"))}</p>
    <ol class="chk">
      <li><span class="num">1</span><div><h3>${esc(L("Apply", "ያመልክቱ"))}</h3><p>${esc(L("Your shop's name, phone and a photo of your shop or trade licence. No ID or bank numbers.", "የሱቅዎ ስም፣ ስልክ እና የሱቅዎ ወይም የንግድ ፈቃድዎ ፎቶ። የመታወቂያ ወይም የባንክ ቁጥር አንጠይቅም።"))}</p></div></li>
      <li><span class="num">2</span><div><h3>${esc(L("We check your shop", "ሱቅዎን እናረጋግጣለን"))}</h3><p>${esc(L("WIZ staff look at every shop before buyers can see it.", "ገዢዎች ከማየታቸው በፊት የWIZ ሰራተኞች እያንዳንዱን ሱቅ ያያሉ።"))}</p></div></li>
      <li><span class="num">3</span><div><h3>${esc(L("Add your items", "እቃዎችዎን ያክሉ"))}</h3><p>${esc(L("Each item shows in the shop after we check it.", "እያንዳንዱ እቃ ካረጋገጥን በኋላ በሱቁ ይታያል።"))}</p></div></li>
    </ol>
    <p class="small">${esc(L("How sellers get paid is still being set up. We'll explain it to you before your first sale.", "ሻጮች የሚከፈላቸው መንገድ ገና እየተዘጋጀ ነው። ከመጀመሪያው ሽያጭዎ በፊት እናስረዳዎታለን።"))}</p>
  </section>`;
}
function signIn() {
  const up = state.authMode === "up",
    fg = state.authMode === "forgot";
  return `<section class="card acc">
    <h2>${esc(fg ? L("Reset your password", "የይለፍ ቃልዎን ይቀይሩ") : up ? L("Create your account", "መለያ ይክፈቱ") : L("Sign in to start", "ለመጀመር ይግቡ"))}</h2>
    ${fg ? "" : `<div class="sttabs" role="tablist"><button type="button" role="tab" data-am="in" aria-selected="${!up}">${esc(L("Sign in", "ግባ"))}</button><button type="button" role="tab" data-am="up" aria-selected="${up}">${esc(L("Create account", "መለያ ክፈት"))}</button></div>`}
    <form id="af" novalidate>
      ${up ? fld("anm", "Your name", "ስምዎ", "", ' maxlength="60" autocomplete="name"') : ""}
      ${fld("aem", "Email", "ኢሜይል", "", ' inputmode="email" autocapitalize="off" autocomplete="email"', "email")}
      ${fg ? "" : fld("apw", up ? "Password (8 or more characters)" : "Password", up ? "የይለፍ ቃል (8 ወይም ከዚያ በላይ ፊደል)" : "የይለፍ ቃል", "", up ? ' minlength="8" autocomplete="new-password"' : ' autocomplete="current-password"', "password")}
      <p class="err" id="ferr" role="alert"></p>${okMsg()}
      <button class="p go" type="submit">${esc(fg ? L("Send the link", "ሊንኩን ላክ") : up ? L("Create account", "መለያ ክፈት") : L("Sign in", "ግባ"))}</button>
      ${up ? "" : `<button type="button" class="lnk" data-am="${fg ? "in" : "forgot"}">${esc(fg ? L("Back to sign in", "ወደ መግቢያ ተመለስ") : L("Forgot password?", "የይለፍ ቃል ረሱ?"))}</button>`}
    </form>
    <p class="small">${esc(L("Already shop on WIZ? Use the same account.", "በWIZ ይገዛሉ? ያንኑ መለያ ይጠቀሙ።"))}</p>
  </section>`;
}
function newPw() {
  return `<section class="card acc"><h1>${esc(L("Choose a new password", "አዲስ የይለፍ ቃል ያስገቡ"))}</h1>
    <form id="af" novalidate>${fld("apw", "New password (8 or more characters)", "አዲስ የይለፍ ቃል (8 ወይም ከዚያ በላይ ፊደል)", "", ' minlength="8" autocomplete="new-password"', "password")}
    <p class="err" id="ferr" role="alert"></p><button class="p go" type="submit">${esc(L("Save password", "የይለፍ ቃሉን አስቀምጥ"))}</button></form></section>`;
}

// The application. A pending or turned-down shop can change everything; the photo is kept unless a new one is added.
function apply() {
  const s = state.shop || {},
    again = s.status === "rejected";
  const hasDoc = state.docPath || s.doc_path;
  return `<section class="card acc">
    <h1>${esc(again ? L("Apply again", "እንደገና ያመልክቱ") : s.id ? L("Change your application", "ማመልከቻዎን ይቀይሩ") : L("Open your shop", "ሱቅዎን ይክፈቱ"))}</h1>
    ${again ? `<div class="note sc-no"><div><b>${esc(L("We couldn't approve your shop yet.", "ሱቅዎን ገና ማጽደቅ አልቻልንም።"))}</b>${s.staff_note ? `<br>${esc(s.staff_note)}` : ""}<br>${esc(L("Fix what's needed below and send it again.", "የሚያስፈልገውን ከታች አስተካክለው እንደገና ይላኩ።"))}</div></div>` : ""}
    <p class="sub">${esc(L("WIZ staff check every shop. We usually reply within a day or two.", "የWIZ ሰራተኞች እያንዳንዱን ሱቅ ያረጋግጣሉ።"))}</p>
    <form id="apf" novalidate>
      ${fld("s_name", "Shop name", "የሱቁ ስም", s.name, ' maxlength="60" required')}
      ${fld("s_phone", "Phone (Telegram)", "ስልክ (ቴሌግራም)", s.phone, ' maxlength="30" inputmode="tel" autocomplete="tel"', "tel")}
      ${fld("s_city", "City or area", "ከተማ ወይም አካባቢ", s.city, ' maxlength="60" placeholder="' + esc(L("e.g. Bangkok, Pratunam", "ለምሳሌ ባንኮክ፣ ፕራቱናም")) + '"')}
      ${fld("s_sells", "What do you sell?", "ምን ይሸጣሉ?", s.sells, ' maxlength="200" placeholder="' + esc(L("e.g. women's dresses and bags", "ለምሳሌ የሴቶች ቀሚስ እና ቦርሳ")) + '"')}
      ${area("s_about", "About your shop (buyers see this)", "ስለ ሱቅዎ (ገዢዎች ያዩታል)", s.about, 300)}
      <label>${esc(L("Photo of your shop or trade licence", "የሱቅዎ ወይም የንግድ ፈቃድዎ ፎቶ"))}</label>
      <div class="acts"><label class="btn" style="margin:0">${esc(hasDoc ? L("Change photo", "ፎቶ ቀይር") : L("Add photo", "ፎቶ አክል"))}<input type="file" id="s_doc" accept="image/*" class="hide"></label>
        <span class="small" id="s_docok">${hasDoc ? esc(state.docPath ? L("Photo added ✓", "ፎቶው ተጨምሯል ✓") : L("We have your photo ✓", "ፎቶዎ ደርሶናል ✓")) : ""}</span></div>
      <p class="small">${esc(L("Only WIZ staff see this photo. We don't ask for ID or bank numbers.", "ይህን ፎቶ የሚያዩት የWIZ ሰራተኞች ብቻ ናቸው። የመታወቂያ ወይም የባንክ ቁጥር አንጠይቅም።"))}</p>
      <h3 class="sc-h3">${esc(L("What you can sell", "መሸጥ የሚችሉት"))}</h3>${RULES()}
      <p class="err" id="ferr" role="alert"></p>
      <button class="p go" type="submit">${esc(L("Send to WIZ", "ወደ WIZ ላክ"))}</button>
      ${state.applying ? `<button type="button" class="lnk" data-do="noapply">${esc(L("Cancel", "ተው"))}</button>` : ""}
    </form>
  </section>`;
}
function pending() {
  const s = state.shop;
  return `<section class="card acc">
    <div class="sth sm"><span class="sav" aria-hidden="true">${esc(initials(s.name))}</span><div class="stn"><h2>${esc(s.name)}</h2><span class="tag sc-wait">${esc(L("Being checked", "እየተረጋገጠ ነው"))}</span></div></div>
    ${okMsg()}
    <p>${esc(L("Thanks! WIZ staff are checking your shop. Come back here to see the answer. Once we approve it, you can add your items.", "እናመሰግናለን! የWIZ ሰራተኞች ሱቅዎን እያረጋገጡ ነው። መልሱን ለማየት ወደዚህ ይመለሱ። ካጸደቅነው በኋላ እቃዎችዎን ማከል ይችላሉ።"))}</p>
    <p class="small">${esc(L("Questions? Message us on Telegram", "ጥያቄ አለዎት? በቴሌግራም ይጻፉልን"))} <a href="https://t.me/${esc(TELEGRAM)}">@${esc(TELEGRAM)}</a></p>
    <button type="button" data-do="apply">${esc(L("Change my application", "ማመልከቻዬን ቀይር"))}</button>
  </section>`;
}

// An approved (or paused) shop: its items and its details.
const STATE = p =>
  p.review === "pending"
    ? ["sc-wait", L("Waiting for WIZ to check", "WIZ እስኪያረጋግጥ በመጠበቅ ላይ")]
    : p.review === "rejected"
      ? ["sc-no", L("Not accepted", "አልተቀበልነውም")]
      : p.active
        ? ["", L("In the shop", "በሱቁ ውስጥ")]
        : ["soft", L("Out of stock (hidden)", "አልቋል (ተደብቋል)")];
function myShop() {
  const s = state.shop,
    paused = s.status === "paused";
  return `<section class="card sthead">
    <div class="sth sm"><span class="sav" aria-hidden="true">${esc(initials(s.name))}</span><div class="stn"><h2>${esc(s.name)}</h2>
      <span class="tag${paused ? " soft" : ""}">${esc(paused ? L("Paused", "ቆሟል") : L("Open", "ክፍት"))}</span></div></div>
    ${paused ? `<p>${esc(L("Your shop is paused, so buyers can't see it right now.", "ሱቅዎ ቆሟል፤ ገዢዎች አሁን ሊያዩት አይችሉም።"))}${s.staff_note ? " " + esc(s.staff_note) : ""}</p>` : `<a class="btn" href="./#store/${esc(s.slug)}">${esc(L("See your shop", "ሱቅዎን ይመልከቱ"))}</a>`}
  </section>
  <div class="sttabs" role="tablist"><button type="button" role="tab" data-tab="items" aria-selected="${state.tab === "items"}">${esc(L("Items", "እቃዎች"))} ${state.items.length}</button><button type="button" role="tab" data-tab="orders" aria-selected="${state.tab === "orders"}">${esc(L("Orders", "ትዕዛዞች"))} ${state.orders.length}</button><button type="button" role="tab" data-tab="details" aria-selected="${state.tab === "details"}">${esc(L("Shop details", "የሱቅ መረጃ"))}</button></div>
  ${state.tab === "details" ? details() : state.tab === "orders" ? orderList() : state.edit ? itemForm() : itemList(paused)}`;
}
function itemList(paused) {
  const rows = state.items
    .map(p => {
      const [k, txt] = STATE(p);
      return `<div class="sci">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : `<span class="sci-ph"></span>`}<div>
      <b>${esc(p.en)}</b><span class="small">${+p.birr ? `${fmt(p.birr)} ${esc(L("birr", "ብር"))}` : esc(L("No birr price yet", "የብር ዋጋ ገና የለም"))}${+p.days ? ` · ${esc(L(`about ${p.days} days`, `${p.days} ቀናት ገደማ`))}` : ""}${p.wholesale === false ? "" : ` · ${esc(L("wholesale OK", "በጅምላ ይሸጣል"))}`}</span> <span class="tag ${k}">${esc(txt)}</span>
      ${p.review === "rejected" && p.review_note ? `<p class="small sc-why">${esc(p.review_note)}</p>` : ""}
      ${paused ? "" : `<div class="acts"><button type="button" data-edit="${p.id}">${esc(L("Change", "ቀይር"))}</button>${p.review === "approved" ? `<button type="button" data-show="${p.id}" data-on="${p.active ? 0 : 1}">${esc(p.active ? L("Mark out of stock", "አልቋል በል") : L("Back in stock", "ተመልሶ አለ"))}</button>` : ""}</div>`}
    </div></div>`;
    })
    .join("");
  return `<section class="card">${okMsg()}
    ${paused ? `<p class="small sc-lock">${esc(L("Adding and changing items is locked while your shop is paused.", "ሱቅዎ በቆመበት ጊዜ እቃ ማከልና መቀየር አይቻልም።"))}</p>` : `<button type="button" class="p go" data-edit="new">${esc(L("Add an item", "እቃ አክል"))}</button>`}
    ${rows || `<p class="small">${esc(L("No items yet. Add your first one: buyers see it after WIZ checks it.", "ገና እቃ የለም። የመጀመሪያውን ያክሉ፤ WIZ ካረጋገጠው በኋላ ገዢዎች ያዩታል።"))}</p>`}
  </section>`;
}
// The item form, in five short parts: photo, name and category, price, options, then wholesale.
// Buyers see nothing of this until WIZ checks the item.
function itemForm() {
  const p = state.edit,
    img = state.imgUrl || p.img || "",
    st = p.id ? STATE(p) : null;
  const part = (n, en, am) => `<h3 class="sc-part"><span>${n}</span>${esc(L(en, am))}</h3>`;
  return `<section class="card acc">
    <h2>${esc(p.id ? L("Change item", "እቃ ቀይር") : L("Add an item", "እቃ አክል"))}</h2>
    ${st ? `<p><span class="tag ${st[0]}">${esc(st[1])}</span></p>` : ""}
    <p class="small">${esc(L("Buyers see the item after WIZ checks it. If you change it later, we check it again.", "WIZ ካረጋገጠው በኋላ ገዢዎች እቃውን ያያሉ። በኋላ ከቀየሩት እንደገና እናረጋግጣለን።"))}</p>
    <form id="itf" novalidate>
      ${part(1, "Photo", "ፎቶ")}
      ${img ? `<img class="sc-img" src="${esc(img)}" alt="">` : ""}
      <div class="acts"><label class="btn" style="margin:0">${esc(img ? L("Change photo", "ፎቶ ቀይር") : L("Add photo", "ፎቶ አክል"))}<input type="file" id="f_img" accept="image/*" class="hide"></label><span class="small" id="f_imgok"></span></div>
      <p class="small">${esc(L("A clear, square photo of the item itself works best.", "የእቃውን ግልጽ፣ ካሬ ፎቶ ቢያስገቡ ይመረጣል።"))}</p>
      ${part(2, "Name and category", "ስምና ምድብ")}
      ${fld("f_en", "Item name in English", "የእቃው ስም በእንግሊዝኛ", p.en, ' maxlength="120" required')}
      ${fld("f_am", "Item name in Amharic (if you can)", "የእቃው ስም በአማርኛ (ከቻሉ)", p.am, ' maxlength="120"')}
      ${pick("f_cat", "Category", "ምድብ", CATS, p.cat || "other")}
      ${part(3, "Price and delivery", "ዋጋና የማድረሻ ጊዜ")}
      ${fld("f_birr", "Price in birr (what buyers pay)", "ዋጋ በብር (ገዢዎች የሚከፍሉት)", p.birr || "", ' inputmode="numeric" step="1" min="1" max="10000000"', "number")}
      <p class="small">${esc(L("Buyers pay exactly this price for one piece. Set it yourself, the way you price it in your shop.", "ገዢዎች ለአንድ እቃ ይህን ዋጋ ብቻ ይከፍላሉ። በሱቅዎ እንደሚሸጡት ዋጋውን ራስዎ ያስቀምጡ።"))}</p>
      ${fld("f_days", "Days to reach the buyer", "ገዢው ጋር ለመድረስ የሚፈጅባቸው ቀናት", p.days || "", ' inputmode="numeric" step="1" min="1" max="60"', "number")}
      <p class="small">${esc(L("Count from the day the buyer pays until the item is in their hands. For example 2 for a shop in Addis. Buyers see “Arrives in about 2 days”.", "ገዢው ከከፈለበት ቀን ጀምሮ እቃው እጁ እስኪገባ ድረስ ይቁጠሩ። ለምሳሌ አዲስ አበባ ላለ ሱቅ 2። ገዢዎች “በ2 ቀናት ገደማ ይደርሳል” ብለው ያያሉ።"))}</p>
      ${part(4, "Colours and sizes", "ቀለሞችና መጠኖች")}
      ${fld("f_colors", "Colours, separated by commas", "ቀለሞች፣ በኮማ ይለዩ", (p.colors || []).join(", "), ' placeholder="Black, White"')}
      ${fld("f_sizes", "Sizes, separated by commas", "መጠኖች፣ በኮማ ይለዩ", (p.sizes || []).join(", "), ' placeholder="S, M, L"')}
      ${part(5, "Wholesale", "ጅምላ")}
      <label class="sc-check"><input type="checkbox" id="f_ws"${p.wholesale === false ? "" : " checked"}> <span>${esc(L("I can sell 10 or more of this item to a shop", "ይህን እቃ 10 እና ከዚያ በላይ ለሱቅ መሸጥ እችላለሁ"))}</span></label>
      <p class="small">${esc(L("Sold out later? Use “Mark out of stock” in your item list. Buyers stop seeing it at once.", "በኋላ ካለቀ በእቃ ዝርዝርዎ ላይ “አልቋል በል” ይጫኑ። ገዢዎች ወዲያው ማየት ያቆማሉ።"))}</p>
      ${RULES()}
      <p class="err" id="ferr" role="alert"></p>
      <button class="p go" type="submit">${esc(L("Send for checking", "ለማረጋገጥ ላክ"))}</button>
      <button type="button" class="lnk" data-do="noedit">${esc(L("Cancel", "ተው"))}</button>
    </form>
  </section>`;
}
// The shop's orders: only its own items in each order. The buyer's name and phone stay with WIZ,
// because WIZ collects the items and delivers them. WIZ staff mark an order paid on the desk;
// after that the shop packs its items and presses "Mark ready" so WIZ knows to collect them.
const when = d =>
  new Date(d).toLocaleDateString(state.lang === "am" ? "am-ET" : "en-GB", {day: "numeric", month: "short"});
const whenT = d =>
  new Date(d).toLocaleString(state.lang === "am" ? "am-ET" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
function orderList() {
  const last = STEPS.length - 1;
  const rows = state.orders
    .map(o => {
      const lines = o.lines || [],
        total = lines.reduce((n, l) => n + (+l.price || 0) * (+l.qty || 1), 0);
      const delivered = last > 0 && o.step === last;
      const [k, txt] = delivered
        ? ["", L("Delivered to the buyer", "ለገዢው ደርሷል")]
        : o.paid
          ? ["", L("Paid", "ተከፍሏል")]
          : ["sc-wait", L("Waiting for payment", "ክፍያ በመጠበቅ ላይ")];
      const act = delivered
        ? ""
        : o.ready_at
          ? `<p class="small sc-ok">${esc(L("You marked it ready", "ዝግጁ ብለዋል"))} ✓ ${esc(when(o.ready_at))}. ${esc(L("WIZ will collect it.", "WIZ ይወስደዋል።"))}</p>`
          : o.paid
            ? `<div class="acts"><button type="button" class="p go" data-ready="${esc(o.code)}">${esc(L("Mark ready", "ዝግጁ ነው በል"))}</button></div><p class="small">${esc(L("Press this when the items are packed and ready for WIZ to collect.", "እቃዎቹ ታሽገው WIZ ሊወስዳቸው ሲዘጋጁ ይህን ይጫኑ።"))}</p>`
            : `<p class="small">${esc(L("Please wait: WIZ tells you here once the buyer has paid. Don't pack it before then.", "እባክዎ ይጠብቁ፦ ገዢው ሲከፍል WIZ እዚህ ያሳውቅዎታል። ከዚያ በፊት አያሽጉት።"))}</p>`;
      return `<div class="sco"><div class="sco-h"><b>${esc(o.code)}</b> <span class="small">${esc(when(o.created_at))}${o.kind === "wholesale" ? ` · ${esc(L("wholesale", "ጅምላ"))}` : ""}</span> <span class="tag ${k}">${esc(txt)}</span></div>
      <ul class="sco-l">${lines.map(l => `<li>${esc(l.name || L("Item", "እቃ"))}${[l.color, l.fit].filter(Boolean).length ? ` <span class="small">(${esc([l.color, l.fit].filter(Boolean).join(", "))})</span>` : ""} × ${esc(+l.qty || 1)} · <b>${fmt((+l.price || 0) * (+l.qty || 1))} ${esc(L("birr", "ብር"))}</b></li>`).join("")}</ul>
      <p class="small">${esc(L("Your items in this order:", "በዚህ ትዕዛዝ ያሉ የእርስዎ እቃዎች፦"))} <b>${fmt(total)} ${esc(L("birr", "ብር"))}</b></p>
      ${act}${msgPart(o.code)}</div>`;
    })
    .join("");
  return `<section class="card">${okMsg()}
    <p class="small">${esc(L("You see only your own items in each order. WIZ keeps the buyer's details and delivers to them.", "በእያንዳንዱ ትዕዛዝ የራስዎን እቃዎች ብቻ ያያሉ። የገዢውን መረጃ WIZ ይይዛል፣ ያደርስላቸዋልም።"))}</p>
    ${rows || `<p class="small">${esc(L("No orders yet. When a buyer orders your items, they show here.", "ገና ትዕዛዝ የለም። ገዢ እቃዎችዎን ሲያዝ እዚህ ይታያል።"))}</p>`}
  </section>`;
}
// Messages about one order between this shop, the buyer and WIZ. The shop sees only messages sent to it.
function msgPart(code) {
  const c = state.counts[code] || {},
    open = state.openMsg === code;
  const btn = `<button type="button" class="ghost" data-msg="${esc(code)}" aria-expanded="${open}">${esc(L("Messages", "መልዕክቶች"))}${c.n ? ` (${c.n})` : ""}</button>${c.wait ? ` <span class="tag sc-wait">${esc(L("The buyer is waiting for your reply", "ገዢው መልስዎን እየጠበቀ ነው"))}</span>` : ""}`;
  if (!open) return `<div class="acts">${btn}</div>`;
  const ms = (state.thread && state.thread.msgs) || [],
    who = m =>
      m.from === "seller" ? L("You", "እርስዎ") : m.from === "buyer" ? L("Buyer", "ገዢ") : L("WIZ team", "የWIZ ቡድን");
  return `<div class="acts">${btn}</div>
    ${
      ms.length
        ? `<ol class="msgs">${ms.map(m => `<li class="${m.from === "seller" ? "me" : ""}"><span class="mwho">${esc(who(m))} · ${esc(whenT(m.at))}</span><p>${esc(m.body)}</p></li>`).join("")}</ol>`
        : `<p class="small">${esc(L("No messages yet. Write to the buyer about this order here.", "እስካሁን መልዕክት የለም። ስለዚህ ትዕዛዝ ለገዢው እዚህ ይጻፉ።"))}</p>`
    }
    <form class="mform" data-msgf="${esc(code)}">
      <textarea maxlength="500" rows="2" aria-label="${esc(L("Type a message", "መልዕክት ይጻፉ"))}" placeholder="${esc(L("Type a message", "መልዕክት ይጻፉ"))}"></textarea>
      <p class="err"></p><button class="p" type="submit">${esc(L("Send", "ላክ"))}</button>
      <p class="small">${esc(L("For your safety, please keep payments on WIZ. WIZ collects the payment and pays you.", "ለደህንነትዎ ክፍያ በWIZ በኩል ብቻ ይሁን። WIZ ክፍያውን ተቀብሎ ይከፍልዎታል።"))}</p>
    </form>`;
}
function details() {
  const s = state.shop;
  return `<section class="card acc">${okMsg()}
    <p class="small">${esc(L("To change your shop's name, message us on Telegram", "የሱቅዎን ስም ለመቀየር በቴሌግራም ይጻፉልን"))} <a href="https://t.me/${esc(TELEGRAM)}">@${esc(TELEGRAM)}</a>.</p>
    <form id="apf" novalidate>
      ${fld("s_phone", "Phone (Telegram)", "ስልክ (ቴሌግራም)", s.phone, ' maxlength="30" inputmode="tel" autocomplete="tel"', "tel")}
      ${fld("s_city", "City or area", "ከተማ ወይም አካባቢ", s.city, ' maxlength="60"')}
      ${fld("s_sells", "What do you sell?", "ምን ይሸጣሉ?", s.sells, ' maxlength="200"')}
      ${area("s_about", "About your shop (buyers see this)", "ስለ ሱቅዎ (ገዢዎች ያዩታል)", s.about, 300)}
      <p class="err" id="ferr" role="alert"></p>
      <button class="p go" type="submit">${esc(L("Save", "አስቀምጥ"))}</button>
    </form>
  </section>`;
}

export {draw};
