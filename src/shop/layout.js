import {state} from "./state.js";
import {$} from "../lib/dom.js";

// Scrolling: the top bar gets a thin line once the page moves, the category bar sticks just under it,
// and a "Back to top" button shows after you scroll far down the shop.
const hd = $("#top"),
  totop = $("#totop");
const setHd = () => document.documentElement.style.setProperty("--hh", hd.offsetHeight + "px");
function onScroll() {
  hd.classList.toggle("scrolled", scrollY > 4);
  totop.classList.toggle("hide", state.view !== "shop" || scrollY < 1200);
}
addEventListener("scroll", onScroll, {passive: true});
addEventListener("hashchange", onScroll);
if ("ResizeObserver" in window) new ResizeObserver(setHd).observe(hd);
else addEventListener("resize", setHd);
setHd();
totop.addEventListener("click", () => {
  scrollTo({top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  hd.querySelector(".logo").focus({preventScroll: true});
});
