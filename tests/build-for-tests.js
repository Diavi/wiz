// Builds each page's code into one plain script that the tests can run in a pretend browser (jsdom),
// with the database library swapped for tests/mock-supabase.js.
import {build} from "vite";
import {fileURLToPath} from "node:url";
import {pickDatabase} from "../tools/db-target.js";

const here = p => fileURLToPath(new URL(p, import.meta.url));
const entries = {
  shop: "../src/shop/main.js",
  seller: "../src/seller/main.js",
  desk: "../src/desk/main.js",
  "mock-global": "./mock-global.js"
};

export async function buildForTests() {
  for (const [name, entry] of Object.entries(entries)) {
    await build({
      configFile: false,
      publicDir: false,
      logLevel: "warn",
      // Tests always build for the test database (and talk to the pretend one in mock-supabase.js).
      define: {__WIZ_DB__: JSON.stringify(pickDatabase({live: false}))},
      resolve: {alias: {"@supabase/supabase-js": here("./mock-supabase.js")}},
      build: {
        outDir: here("./.build"),
        emptyOutDir: false,
        minify: false,
        lib: {
          entry: here(entry),
          name: "wiz_" + name.replace("-", "_"),
          formats: ["iife"],
          fileName: () => name + ".js"
        }
      }
    });
  }
}
