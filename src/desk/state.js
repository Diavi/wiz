// What the desk knows right now, shared by its parts.
export const state = {
  orders: [], // the newest 300 orders, with their tracking photos
  settings: null, // shop settings (fees, how to pay, next shipment)
  tab: "all", // the order list's filter: "all", a step number, "ws" (wholesale) or "msg" (messages)
  open: new Set(), // the orders whose details are open
  mcounts: {}, // messages per order: {code: {n, wait}} (wait = the buyer wrote last)
  threads: {} // the open message threads, by order code
};
