// Vite builds the website: it joins each page's JavaScript and CSS into small files with a fingerprint
// in their name (like main-3fa2c1.js), so phones always load the newest version after a change.
import {defineConfig, loadEnv} from "vite";
import {pickDatabase} from "./src/lib/db-target.js";

export default defineConfig(({command, mode, isPreview}) => {
  // npm run dev: stop before anything starts if the copy on your computer would use the LIVE database.
  // (npm run build and npm run preview make and show the real website, which always uses live.)
  if (command === "serve" && !isPreview) {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const db = pickDatabase({
      production: false,
      url: env.VITE_SUPABASE_URL,
      key: env.VITE_SUPABASE_KEY,
      allowLive: env.VITE_ALLOW_LIVE_DB
    });
    if (db.error) throw new Error("\n\n  WIZ: " + db.error + "\n");
    if (db.isLive) console.warn("\n  WIZ: careful, this copy uses the LIVE database (VITE_ALLOW_LIVE_DB=yes).\n");
  }

  return {
    // The shop lives at https://diavi.github.io/wiz/
    base: "/wiz/",
    build: {
      rollupOptions: {
        // The four pages of the site
        input: {
          shop: "index.html",
          seller: "seller.html",
          desk: "admin.html",
          terms: "terms.html"
        },
        // The database library goes in its own file, so a change to WIZ's code doesn't make phones download it again.
        output: {
          advancedChunks: {groups: [{name: "supabase", test: /node_modules/}]}
        }
      }
    }
  };
});
