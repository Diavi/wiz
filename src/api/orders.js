// Orders: placing, tracking and paying (buyers), and the order list (staff).
import {sb, ok, publicUrl} from "./client.js";
import {shrink} from "../lib/photos.js";

// The order goes through the database's place_order step, which looks up each item's shop and birr price itself,
// so nobody can change a price in the browser. Returns the new order code, like WIZ-AB23CD45.
export async function createOrder(o) {
  return ok(await sb.rpc("place_order", {o}));
}

// An order's progress by its code, without the buyer's name or phone.
export async function track(code) {
  const d = ok(await sb.rpc("track", {p_code: code.trim()}));
  if (!d) return null;
  d.photos = (d.photos || []).map(p => ({...p, url: publicUrl(p.path)}));
  return d;
}

// The buyer types the transaction number of their payment. Only works while the payment isn't confirmed yet.
export async function sendPayRef(code, ref) {
  ok(await sb.rpc("submit_pay_ref", {p_code: code, p_ref: ref}));
}

// The signed-in buyer's own orders.
export async function myOrders() {
  return ok(await sb.rpc("my_orders")) || [];
}

// THE DESK (staff only; the database checks).
export async function orders() {
  const os = ok(await sb.from("orders").select("*").order("created_at", {ascending: false}).limit(300));
  const ps = ok(
    await sb
      .from("photos")
      .select("*")
      .in("code", os.map(o => o.code).concat("-"))
  );
  return os.map(o => ({...o, photos: ps.filter(p => p.code === o.code).map(p => ({...p, url: publicUrl(p.path)}))}));
}
export async function updateOrder(code, patch) {
  ok(await sb.from("orders").update(patch).eq("code", code));
}
// A tracking photo for one step of an order.
export async function addPhoto(code, step, file) {
  const blob = await shrink(file);
  const path = code + "/" + step + "-" + Date.now() + ".jpg";
  ok(await sb.storage.from("photos").upload(path, blob, {contentType: "image/jpeg"}));
  ok(await sb.from("photos").insert({code, step, path}));
}
export async function deletePhoto(p) {
  ok(await sb.from("photos").delete().eq("id", p.id));
  await sb.storage.from("photos").remove([p.path]);
}
