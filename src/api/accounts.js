// Accounts. Buyers, sellers and staff use the same kind of account (email and password).
// Being signed in never makes someone staff: the desk checks isStaff(), which reads the admins list in the database.
import {sb, ok} from "./client.js";

export async function account() {
  const r = await sb.auth.getSession();
  return r.data.session?.user || null;
}
export function onAccount(fn) {
  sb.auth.onAuthStateChange((ev, s) => fn(ev, s?.user || null));
}
// Sign up. When the project asks people to confirm their email first, there is no session yet: the page says "check your email".
export async function signUp(email, password, name, back) {
  const r = ok(await sb.auth.signUp({email, password, options: {data: {name}, emailRedirectTo: back}}));
  if (r.session && name) await saveProfile({name});
  return {confirm: !r.session};
}
export async function signIn(email, password) {
  ok(await sb.auth.signInWithPassword({email, password}));
}
export async function signOut() {
  await sb.auth.signOut();
}
export async function resetPassword(email, back) {
  ok(await sb.auth.resetPasswordForEmail(email, {redirectTo: back}));
}
export async function setPassword(password) {
  ok(await sb.auth.updateUser({password}));
}
export async function isStaff() {
  const r = await sb.rpc("is_admin");
  return !r.error && r.data === true;
}

// The buyer's own name, phone and city, used to fill in checkout.
export async function profile() {
  const u = await account();
  if (!u) return null;
  const r = ok(await sb.from("profiles").select("name,phone,city").eq("id", u.id).maybeSingle());
  return r || {name: u.user_metadata?.name || "", phone: "", city: ""};
}
export async function saveProfile(p) {
  const u = await account();
  if (!u) throw new Error("Please sign in first");
  const row = {id: u.id};
  ["name", "phone", "city"].forEach(k => {
    if (p[k] != null) row[k] = String(p[k]).trim();
  });
  ok(await sb.from("profiles").upsert(row));
}
