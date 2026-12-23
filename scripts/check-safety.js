// Safety check: looks through every file in the repository for things that must never be committed.
// Run: npm run check:safety   (GitHub also runs it on every pull request.)
//
// It fails when it finds:
// 1. an .env file (only .env.example may be committed; .env files hold each person's own settings)
// 2. a secret key: a Supabase secret key (sb_secret_...), a service_role key, a private key or a Telegram bot token
// 3. the live database's address or key in code outside tools/db-target.js, the one place that may name it
// 4. a way back to the live database from a computer: VITE_ALLOW_LIVE_DB, or site code reading VITE_SUPABASE_*
//    settings itself instead of using what the build chose
// 5. the live database in .env.example, which must point at the test database
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {LIVE_REF, LIVE_KEY} from "../tools/db-target.js";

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

  const isCode = /^(src\/|tools\/|scripts\/|tests\/|public\/|[^/]+\.html$|[^/]+\.config\.js$)/.test(file);
  if (isCode && file !== "tools/db-target.js" && (text.includes(LIVE_REF) || text.includes(LIVE_KEY)))
    problems.push(`${file}: names the live database; only tools/db-target.js may`);
  const mayNameOldSwitch = /^(tools\/db-target\.js|scripts\/check-safety\.js|tests\/.*)$|\.md$/.test(file);
  if (!mayNameOldSwitch && /VITE_ALLOW_LIVE_DB/.test(text))
    problems.push(`${file}: VITE_ALLOW_LIVE_DB is not allowed; a computer can't use the live database`);
  if (/^src\//.test(file) && /import\.meta\.env\.VITE_SUPABASE/.test(text))
    problems.push(`${file}: reads VITE_SUPABASE_* itself; use SUPABASE_URL and SUPABASE_KEY from src/config.js`);
  if (file === ".env.example" && (text.includes(LIVE_REF) || text.includes(LIVE_KEY)))
    problems.push(".env.example: must point at the test database, not live");
}

if (problems.length) {
  console.error("Safety check failed:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`Safety check passed (${files.length} files).`);
