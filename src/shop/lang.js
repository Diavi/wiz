// English and Amharic: t("key") gives the word for the chosen language, L("English", "Amharic") picks one of two.
import {state} from "./state.js";
import {T} from "./words.js";

try {
  state.lang = localStorage.getItem("wiz-lang") || "en";
} catch (e) {}
const EN = {};
document.querySelectorAll("[data-t]").forEach(e => {
  EN[e.dataset.t] = e.textContent;
});
document.querySelectorAll("[data-tp]").forEach(e => {
  EN[e.dataset.tp] = e.placeholder;
});
document.querySelectorAll("[data-ta]").forEach(e => {
  EN[e.dataset.ta] = e.getAttribute("aria-label");
});
const D = () => T[state.lang === "am" ? "am" : "en"];
const t = k => (state.lang === "am" ? T.am[k] : (T.en[k] ?? EN[k])) ?? T.en[k] ?? EN[k] ?? k;
const L = (en, am) => (state.lang === "am" ? am : en);

export {D, L, t};
