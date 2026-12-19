// Products and stores.
import {sb, ok, publicUrl} from "./client.js";
import {shrink} from "../lib/photos.js";

const arr = v => (Array.isArray(v) ? v : []);

// A store's web name, like "new-balance" for New Balance. Used in the store page's address (#store/new-balance).
export const slugOf = n =>
  String(n || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

// A database row as the shop uses it. The database calls the seller's shop name "store"; the shop calls it "seller".
function fromRow(r) {
  const st = r.sellers || null;
  return {
    id: r.id,
    market: r.market || "th",
    shop: r.shop || "",
    seller: r.store || "",
    brand: r.brand || "",
    storeSlug: st ? st.slug : r.brand ? slugOf(r.brand) : "wiz",
    storeName: st ? st.name : r.brand ? r.brand + " official store" : "WIZ Market",
    storeKind: st ? st.kind : r.brand ? "official" : "house",
    storeAbout: (st && st.about) || "",
    storeCity: (st && st.city) || "",
    en: r.en || "",
    am: r.am || "",
    price: +r.price || 0,
    birr: +r.birr || 0,
    size: r.size || "s",
    cat: r.cat || "",
    rating: +r.rating || 0,
    reviews: +r.reviews || 0,
    sold: +r.sold || 0,
    photos: !!r.photos,
    img: r.img || "",
    link: r.link || "",
    checked: r.checked || "",
    colors: arr(r.colors),
    sizes: arr(r.sizes),
    soldout: arr(r.soldout),
    addis: +r.addis || 0,
    ws: r.wholesale !== false,
    days: +r.days || 0
  };
}

// The shop's products. Buyers only get items that are switched on and approved, from approved sellers (the database checks).
// loadProducts() fetches them once; products() then gives the list without asking the database again.
// If they can't load, products() is empty and productsFailed() is true, so the shop can say so and offer to try again.
let list = [],
  failed = false;
const good = p => p && +p.birr > 0 && p.img;

export async function loadProducts() {
  try {
    const r = await sb
      .from("products")
      .select(
        "id,market,shop,store,brand,en,am,price,birr,size,cat,rating,reviews,sold,photos,img,link,checked,colors,sizes,soldout,addis,wholesale,days,sellers(slug,name,kind,about,city)"
      )
      .order("sort")
      .order("id");
    if (r.error) throw r.error;
    list = r.data.map(fromRow).filter(good);
    failed = false;
  } catch (e) {
    console.error("Products did not load", e);
    list = [];
    failed = true;
  }
  return list;
}
export const products = () => list;
export const productsFailed = () => failed;

// THE DESK (staff only; the database checks).
// Every item, also the hidden ones.
export async function allProducts() {
  return ok(await sb.from("products").select("*").order("sort").order("id"));
}
export async function saveProduct(p) {
  const {id, ...rest} = p;
  if (id) {
    ok(await sb.from("products").update(rest).eq("id", id));
    return;
  }
  if (!rest.seller_id) throw new Error("Pick a store");
  ok(await sb.from("products").insert(rest));
}
// A product photo goes to the photos folder online; the product keeps its full web address.
export async function uploadProductImg(file) {
  const blob = await shrink(file, 900);
  const path = "products/" + Date.now() + ".jpg";
  ok(await sb.storage.from("photos").upload(path, blob, {contentType: "image/jpeg"}));
  return publicUrl(path);
}
// New items from sellers that wait for staff to approve them.
export async function waitingProducts() {
  return ok(
    await sb
      .from("products")
      .select("id,en,am,price,birr,size,cat,img,colors,sizes,review,review_note,updated_at,sellers(name,slug)")
      .neq("review", "approved")
      .order("updated_at")
  );
}
export async function reviewProduct(id, review, note) {
  ok(
    await sb
      .from("products")
      .update({review, review_note: String(note || "").slice(0, 300)})
      .eq("id", id)
  );
}

// Stores on WIZ: WIZ Market itself, one store for each brand's official store WIZ picks items from, and sellers' shops.
export async function sellers() {
  return ok(await sb.from("sellers").select("id,name,slug,kind,brand,source,status").order("kind").order("name"));
}
export async function addStore(brand, source) {
  const r = ok(
    await sb
      .from("sellers")
      .insert({
        name: brand + " official store",
        slug: slugOf(brand),
        kind: "official",
        brand,
        source,
        status: "approved"
      })
      .select("id,name,slug,kind,brand,source,status")
  );
  return r[0];
}
