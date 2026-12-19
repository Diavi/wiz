// Shop settings: fees, markets, how to pay, the next shipment. One row in the "settings" table.
import {sb, ok} from "./client.js";
import {shrink} from "../lib/photos.js";

// Used for any setting the database row doesn't have yet.
const DEFAULTS = {
  service: 700,
  fee_s: 0,
  fee_m: 800,
  fee_l: 2300,
  bulk: [
    {min: 3, off: 5},
    {min: 6, off: 8}
  ],
  wholesale_min: 10,
  bag_close: "",
  bag_note: "",
  pay_info: "",
  pay_qr: "",
  partners: [],
  markets: [
    {
      id: "th",
      name: "Thailand",
      am: "ታይላንድ",
      cur: "THB",
      mult: 7.75,
      delivery: 500,
      open: true,
      shops: ["Lazada", "Shopee", "Shein", "Temu"]
    },
    {
      id: "cn",
      name: "China",
      am: "ቻይና",
      cur: "CNY",
      mult: 0,
      delivery: 0,
      open: false,
      shops: ["AliExpress", "Taobao", "1688"]
    },
    {
      id: "ae",
      name: "Dubai",
      am: "ዱባይ",
      cur: "AED",
      mult: 0,
      delivery: 0,
      open: false,
      shops: ["Amazon", "Noon", "Namshi"]
    }
  ]
};

export async function settings() {
  const r = await sb.from("settings").select("*").eq("id", 1).maybeSingle();
  return {...DEFAULTS, ...(r.data || {})};
}

// Staff only (the database checks).
export async function saveSettings(s) {
  ok(await sb.from("settings").update(s).eq("id", 1));
}

// The payment QR picture goes in the photos folder online; settings keep its path.
export async function uploadQr(file) {
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const blob = ext === "jpg" ? await shrink(file, 1400) : file;
  const path = "pay/qr-" + Date.now() + "." + ext;
  ok(await sb.storage.from("photos").upload(path, blob, {contentType: ext === "jpg" ? "image/jpeg" : file.type}));
  return path;
}

// One market (Thailand, China, Dubai) from the settings, or the first one.
export const market = (s, id) => (s.markets || []).find(m => m.id === id) || s.markets[0];
