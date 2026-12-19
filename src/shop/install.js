import {$} from "../lib/dom.js";

// WIZ as a phone app. The browser reads manifest.json (name and icon) and sw.js (opens fast, works with weak internet).
// sw.js runs only on the real https site; anywhere else this quietly does nothing.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
// The "Add WIZ to your phone" card in Account: a button on Android/Chrome, steps on iPhone, hidden inside the app itself.
let installAsk = null;
function drawAppCard() {
  const card = $("#appcard");
  if (!card) return;
  const inApp =
    navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  const ua = navigator.userAgent || "",
    ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  card.classList.toggle("hide", inApp);
  $("#appbtn").classList.toggle("hide", !installAsk);
  $("#appios").classList.toggle("hide", !!installAsk || !ios);
  $("#appand").classList.toggle("hide", !!installAsk || ios);
}
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installAsk = e;
  drawAppCard();
});
addEventListener("appinstalled", () => {
  installAsk = null;
  const c = $("#appcard");
  if (c) c.classList.add("hide");
});
$("#appbtn").addEventListener("click", async () => {
  if (!installAsk) return;
  const ask = installAsk;
  installAsk = null;
  ask.prompt();
  try {
    await ask.userChoice;
  } catch (e) {}
  drawAppCard();
});
drawAppCard();
