// What the shop remembers while it is open, shared by all its parts.
// Each part reads and changes these through `state`, so there is one place to look.
export const state = {
  settings: null, // shop settings from the database (fees, how to pay, next shipment)
  lang: "en", // "en" or "am"
  bag: [], // items the buyer picked: {pid, name, am, img, birr, qty, color, fit, market}
  lastTrack: null, // the order last shown on Track, so a language change can redraw it
  view: "shop", // the screen showing now (see router.js)
  lastHash: "", // the address part after # last time the screen changed
  // the Products screen
  cat: "all", // category chip
  brand: "", // brand chip
  store: "", // store page being shown, like "nike" for #store/nike
  query: "", // search words
  mode: "me", // "me" (buy for yourself) or "ws" (wholesale quote)
  storeTab: "p", // store page tab: "p" products, "r" reviews
  // the product page
  itemId: null, // the product shown on #item/12
  itemFrom: "" // the screen the buyer came from, for the Back button
};
