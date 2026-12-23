// Checks that a pull request's description has the report every WIZ pull request must give (see AGENTS.md).
// GitHub runs it on every pull request and passes the description in PR_BODY.
// Try it yourself: PR_BODY="$(cat .github/pull_request_template.md)" node scripts/check-pr-report.js
const body = (process.env.PR_BODY || "").replace(/<!--[\s\S]*?-->/g, "");

const SECTIONS = [
  "Task and assigned agent",
  "Changes made",
  "Test results",
  "Remaining issues",
  "Next recommended action"
];
const AGENTS = ["Claude", "Codex", "ChatGPT", "Dav"];
const problems = [];

// The text under each "## Heading", up to the next heading.
const parts = {};
let current = null;
for (const line of body.split(/\r?\n/)) {
  const h = line.match(/^#{2,3}\s+(.+?)\s*$/);
  if (h) parts[(current = h[1])] = "";
  else if (current) parts[current] += line + "\n";
}

for (const s of SECTIONS) {
  if (!(s in parts)) problems.push(`missing the "## ${s}" section`);
  else if (!parts[s].replace(/[-*\s]/g, "")) problems.push(`the "## ${s}" section is empty`);
}

const agentLine = body.match(/^[ \t]*[-*]?[ \t]*\**Assigned agent\**:[ \t]*(.*)$/im);
const named = agentLine ? AGENTS.filter(a => new RegExp(`\\b${a}\\b`, "i").test(agentLine[1])) : [];
if (named.length !== 1) problems.push(`"Assigned agent:" must name exactly one of ${AGENTS.join(", ")}`);

if (problems.length) {
  console.error("The pull request description is missing parts of the report:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("Pull request report is complete.");
