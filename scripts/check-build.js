// Build check: after `npm run build` on a computer or on a pull request, the finished site in dist/ must
// talk to the test database only. It fails if dist/ contains the live database's address or key.
// (Only GitHub's deploy workflow makes a live build, and it doesn't run this check.) Run: npm run check:build
import {readdirSync, readFileSync, statSync} from "node:fs";
import {join} from "node:path";
import {LIVE_REF, LIVE_KEY, TEST_REF} from "../tools/db-target.js";

const dir = process.argv[2] || "dist";
const files = [];
const walk = d => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|json|css)$/.test(name)) files.push(p);
  }
};
try {
  walk(dir);
} catch {
  console.error(`No ${dir}/ folder. Run npm run build first.`);
  process.exit(1);
}

const problems = [];
let sawTest = false;
for (const f of files) {
  const text = readFileSync(f, "utf8");
  if (text.includes(LIVE_REF) || text.includes(LIVE_KEY)) problems.push(`${f}: contains the LIVE database`);
  if (text.includes(TEST_REF)) sawTest = true;
}
if (!sawTest) problems.push("no file contains the test database (wiz-test): the build didn't pick it");

if (problems.length) {
  console.error("Build check failed:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`Build check passed: ${dir}/ uses the test database only (${files.length} files).`);
