// Opens a page in jsdom (a pretend browser that runs in Node) and runs scripts in it.
import {JSDOM} from "jsdom";
import {readFileSync} from "node:fs";

export async function openPage(htmlFile, scripts, {hash = "", mock = {}, storage = {}} = {}) {
  const html = readFileSync(htmlFile, "utf8").replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, {
    url:
      "https://diavi.github.io/wiz/" +
      (htmlFile.match(/[^/]+$/)[0] === "index.html" ? "" : htmlFile.match(/[^/]+$/)[0]) +
      hash,
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const w = dom.window;
  w.__mock = mock;
  w.__calls = [];
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
  for (const s of scripts) w.eval(readFileSync(s, "utf8"));
  await settle(w);
  return w;
}

// Wait until the page's own async work (loading from the mock database) has finished.
export async function settle(w, rounds = 20) {
  for (let i = 0; i < rounds; i++) await new Promise(r => w.setTimeout(r, 0));
}
