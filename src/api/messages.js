// Order messages between the buyer, the order's shops and WIZ staff.
// The database decides who is writing and who may read: the signed-in buyer who owns the order,
// the shop a message is with, or staff. orderThread says which of the three you are ("as"), or null if none.
import {sb, ok} from "./client.js";

export async function orderThread(code) {
  return ok(await sb.rpc("order_thread", {p_code: code})) || null;
}
export async function postMessage(code, shop, body) {
  ok(await sb.rpc("post_order_message", {p_code: code, p_shop: shop || null, p_body: body}));
}
// For the desk and the seller's order list: {code: {n: how many, wait: true when the buyer wrote last}}
export async function messageCounts() {
  return ok(await sb.rpc("message_counts")) || {};
}
