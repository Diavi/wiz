// What the Seller Centre knows right now, shared by its parts.
export const state = {
  lang: "en", // "en" or "am"
  acct: null, // the signed-in account, or null
  shop: null, // this account's shop (from seller_me), or null if they haven't applied
  items: [], // this shop's items
  orders: [], // this shop's part of each order (no buyer name or phone)
  authMode: "in", // in | up | forgot | newpw
  applying: false, // true while a pending or rejected shop edits its application
  tab: "items", // items | orders | details (for an approved shop)
  edit: null, // the item being added ({}) or changed, or null
  docPath: "", // the shop photo just uploaded
  imgUrl: "", // the item photo just uploaded
  note: "", // a short message to show once (saved, sent, error)
  counts: {}, // messages per order: {code: {n, wait}} (wait = the buyer wrote last)
  openMsg: "", // the order whose messages are open
  thread: null // that order's messages (only the ones with this shop)
};
