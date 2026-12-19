// The Seller Centre (seller.html), and staff checking new sellers on the desk.
// The database only lets a seller see and change their own shop and items.
import {sb, ok, publicUrl} from "./client.js";
import {account} from "./accounts.js";
import {shrink} from "../lib/photos.js";

export async function sellerMe() {
  return ok(await sb.rpc("seller_me")) || null;
}
// A photo of the shop, sent with the application. Only staff can open it.
export async function uploadSellerDoc(file) {
  const u = await account();
  if (!u) throw new Error("Please sign in first");
  const path = u.id + "/shop-" + Date.now() + ".jpg";
  ok(await sb.storage.from("seller-docs").upload(path, await shrink(file, 1600), {contentType: "image/jpeg"}));
  return path;
}
export async function sellerApply(f) {
  return ok(
    await sb.rpc("seller_apply", {
      p_name: f.name,
      p_phone: f.phone,
      p_city: f.city,
      p_sells: f.sells,
      p_about: f.about,
      p_doc: f.doc
    })
  );
}
export async function sellerProducts() {
  return ok(await sb.rpc("seller_products")) || [];
}
export async function uploadSellerImg(file) {
  const u = await account();
  if (!u) throw new Error("Please sign in first");
  const path = "sellers/" + u.id + "/" + Date.now() + ".jpg";
  ok(await sb.storage.from("photos").upload(path, await shrink(file, 900), {contentType: "image/jpeg"}));
  return publicUrl(path);
}
export async function sellerSaveProduct(p) {
  return ok(await sb.rpc("seller_save_product", {p}));
}
export async function sellerSetActive(id, on) {
  ok(await sb.rpc("seller_set_active", {p_id: id, p_active: !!on}));
}
// The seller's own orders: only their shop's lines, never the buyer's name or phone.
export async function sellerOrders() {
  return ok(await sb.rpc("seller_orders")) || [];
}
export async function sellerMarkReady(code) {
  return ok(await sb.rpc("seller_mark_ready", {p_code: code}));
}

// THE DESK (staff only; the database checks).
export async function sellerApps() {
  return ok(
    await sb
      .from("sellers")
      .select("id,name,slug,status,about,city,created_at,seller_accounts(phone,sells,doc_path,staff_note)")
      .eq("kind", "shop")
      .order("created_at", {ascending: false})
  );
}
export async function docUrl(path) {
  const r = await sb.storage.from("seller-docs").createSignedUrl(path, 600);
  return r.error ? "" : r.data.signedUrl;
}
export async function setSellerStatus(id, status, note) {
  ok(await sb.from("sellers").update({status}).eq("id", id));
  ok(
    await sb
      .from("seller_accounts")
      .update({staff_note: String(note || "").slice(0, 300)})
      .eq("seller_id", id)
  );
}
