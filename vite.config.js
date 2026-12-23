// Vite builds the website: it joins each page's JavaScript and CSS into small files with a fingerprint
// in their name (like main-3fa2c1.js), so phones always load the newest version after a change.
import {defineConfig, loadEnv} from "vite";
import {isLiveBuild, pickDatabase} from "./tools/db-target.js";

export default defineConfig(({command, mode}) => {
  // Which database this build talks to (see tools/db-target.js). Anything unsafe stops here with a message.
  const db = pickDatabase({
    live: isLiveBuild(command, process.env),
    env: loadEnv(mode, process.cwd(), "VITE_")
  });
  if (db.target === "live") console.log("\n  WIZ: live build for " + db.liveHosts.join(", ") + "\n");

  return {
    // The shop lives at https://diavi.github.io/wiz/
    base: "/wiz/",
    // The database choice is written into the code here; the site can't change it later.
    define: {__WIZ_DB__: JSON.stringify(db)},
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
