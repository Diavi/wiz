// Reviews. A buyer can review only a delivered order and the items in it.
// A review shows to others only after staff approve it on the desk.
import {sb, ok} from "./client.js";

// Reviews of a whole order (shown on Home).
export async function submitReview(code, stars, body, name) {
  ok(await sb.rpc("submit_review", {p_code: code, p_stars: stars, p_body: body, p_name: name}));
}
export async function reviews() {
  const r = await sb.rpc("list_reviews");
  return r.error ? [] : r.data || [];
}

// Reviews of single products.
export async function productRatings() {
  const r = await sb.rpc("product_ratings");
  return r.error ? [] : r.data || [];
}
export async function productReviews(id) {
  const r = await sb.rpc("product_reviews_of", {p_product: id});
  return r.error ? [] : r.data || [];
}
// The shop items in one delivered order, with the buyer's review of each if any.
export async function orderProducts(code) {
  return ok(await sb.rpc("order_products", {p_code: code})) || [];
}
export async function submitProductReview(code, id, stars, body, name, fit) {
  ok(
    await sb.rpc("submit_product_review", {
      p_code: code,
      p_product: id,
      p_stars: stars,
      p_body: body,
      p_name: name,
      p_fit: fit || null
    })
  );
}

// THE DESK (staff only; the database checks).
export async function allReviews() {
  return ok(await sb.from("reviews").select("*").order("created_at", {ascending: false}).limit(200));
}
export async function updateReview(id, patch) {
  ok(await sb.from("reviews").update(patch).eq("id", id));
}
export async function deleteReview(id) {
  ok(await sb.from("reviews").delete().eq("id", id));
}
export async function allProductReviews() {
  return ok(
    await sb.from("product_reviews").select("*, products(en)").order("created_at", {ascending: false}).limit(300)
  );
}
export async function updateProductReview(id, patch) {
  ok(await sb.from("product_reviews").update(patch).eq("id", id));
}
export async function deleteProductReview(id) {
  ok(await sb.from("product_reviews").delete().eq("id", id));
}
