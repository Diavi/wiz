// WIZ as a phone app: this small helper runs in the background once a buyer adds WIZ to their home screen.
// It always asks the internet first, so buyers get the newest prices and pages.
// Only when there is no connection does it show the last copy it saved, so the app still opens.
// It never touches orders, sign-in or payments: those go to the database, which this file does not handle.
// Change the number when this file changes, so phones drop copies saved by the old version.
const CACHE = "wiz-v2";
// The basic pages saved when the app is added to a phone. The JavaScript and CSS files have a fingerprint in their
// names (see vite.config.js), so they aren't listed: each one is saved the first time it loads.
const SHELL = ["./", "index.html", "manifest.json", "icon-192.png", "icon.svg"];

self.addEventListener("install", e => {
  // save the basic pages once; a file that fails to load is simply skipped
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  // remove copies saved by older versions of this file
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;  // the database and other sites go straight to the internet
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true})
      .then(r => r || (req.mode === "navigate" ? caches.match("index.html", {ignoreSearch: true}) : undefined))
      .then(r => r || new Response("You're offline. Please check your connection.", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}})))
  );
});
