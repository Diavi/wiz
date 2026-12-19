// The one connection to the database (Supabase) that every other file in this folder uses.
import {createClient} from "@supabase/supabase-js";
import {SUPABASE_URL, SUPABASE_KEY} from "../config.js";

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

// Supabase answers {data, error}. ok() gives back the data, or stops with the error so the page can show it.
export const ok = r => {
  if (r.error) throw r.error;
  return r.data;
};

// The web address of a file in the public "photos" folder.
export const publicUrl = path => sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
export const fileUrl = path => (path ? publicUrl(path) : "");
