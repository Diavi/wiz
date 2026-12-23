// Safety check: looks through every file in the repository for things that must never be committed.
// Run: npm run check:safety   (GitHub also runs it on every pull request.)
//
// It fails when it finds:
// 1. an .env file (only .env.example may be committed; .env files hold each person's own settings)
// 2. a secret key: a Supabase secret key (sb_secret_...), a service_role key, a private key or a Telegram bot token
// 3. the live database's address in website code outside src/lib/db-target.js, the one place that may name it
// 4. the live database in .env.example, which must point at the test database
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {LIVE_REF} from "../src/lib/db-target.js";

const files = execFileSync("git", ["ls-files", "-z"], {encoding: "utf8"}).split("\0").filter(Boolean);
const problems = [];
const TEXT = /\.(js|mjs|cjs|json|md|html|css|sql|yml|yaml|txt|svg|example|toml)$|^\.[a-z]+rc|^[^.]+$/i;

// A JWT is three base64 parts; Supabase's old keys are JWTs with a "role" inside. service_role ones are secret.
function secretJwts(text) {
  const found = [];
  for (const m of text.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) {
    try {
      const body = JSON.parse(Buffer.from(m[1], "base64url").toString("utf8"));
      if (body.role && body.role !== "anon") found.push(body.role);
    } catch {
      // not a key after all: skip it
    }
  }
  return found;
}

for (const file of files) {
  const name = file.split("/").pop();
  if (/^\.env(\..+)?$/.test(name) && name !== ".env.example")
    problems.push(`${file}: .env files must not be committed`);
  if (!TEXT.test(name) || file.startsWith("public/products/")) continue;

  const text = readFileSync(file, "utf8");
  if (/sb_secret_[\w-]{10,}/.test(text)) problems.push(`${file}: contains a Supabase secret key (sb_secret_...)`);
  for (const role of secretJwts(text)) problems.push(`${file}: contains a Supabase key with the "${role}" role`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) problems.push(`${file}: contains a private key`);
  if (/\b\d{8,10}:AA[\w-]{33}\b/.test(text)) problems.push(`${file}: looks like a Telegram bot token`);

  const isSiteCode = /^(src\/|[^/]+\.html$|vite\.config\.js$)/.test(file);
  if (isSiteCode && file !== "src/lib/db-target.js" && text.includes(LIVE_REF))
    problems.push(`${file}: names the live database; use src/lib/db-target.js instead`);
  if (file === ".env.example" && text.includes(LIVE_REF))
    problems.push(".env.example: must point at the test database, not live");
}

if (problems.length) {
  console.error("Safety check failed:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`Safety check passed (${files.length} files).`);
