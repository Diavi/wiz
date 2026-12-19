// Vite builds the website: it joins each page's JavaScript and CSS into small files with a fingerprint
// in their name (like main-3fa2c1.js), so phones always load the newest version after a change.
import {defineConfig} from "vite";

export default defineConfig({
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
});
