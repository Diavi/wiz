# Instructions for AI agents working on WIZ Market

Every AI agent (Claude, ChatGPT, Codex and any other) reads this file before it changes anything. Tool-specific
files such as `CLAUDE.md` only point here and add a few notes: the rules live in this one file.

## What WIZ is

WIZ Market is an online marketplace for Ethiopia: "shop the world, pay in birr". Buyers order from sellers in
Ethiopia and from shops abroad, pay in birr and track each order. It is a real shop with real buyers' data.

- Live site: https://diavi.github.io/wiz/ (the shop `/`, the Seller Centre `/seller.html`, the staff desk
  `/admin.html`). Every change that reaches `main` goes live by itself (`.github/workflows/deploy.yml`).
- Code: plain HTML, CSS and JavaScript modules, built with Vite. No framework. See `README.md` for the folders.
- Database, sign-in and photos: Supabase. Two projects:
  - **WIZ** (`bbkzuzbkrxpvgunhigao`): the **live** database. Real orders, buyers and sellers.
  - **wiz-test** (`fjopinlzsdsvwwyapqsk`): the **test** database. Safe to break.

## The team

| Who     | Role                                                        |
| ------- | ----------------------------------------------------------- |
| Dav     | Owner and final decision-maker. Approves every merge.       |
| Claude  | Technical lead: plans tasks, writes issues, implements some |
| ChatGPT | Independent reviewer of every pull request; may implement   |
| Codex   | Implements the tasks assigned to it                         |

The full flow is in [docs/agent-workflow.md](docs/agent-workflow.md).

## Rules every agent follows

1. **One task, one agent.** Every task is a GitHub Issue with exactly one assigned agent. Only that agent writes
   code for it. Other agents review or comment; they don't push to that branch.
2. **Own branch, draft pull request.** Work on a branch named `<agent>/<issue>-<short-name>`, for example
   `codex/12-bag-total`, made from the newest `main`. Open a **draft** pull request early and push to it as you go.
   Don't use the branch names `workspace/codex`, `workspace/claude` or `workspace/gemini`: Dav uses them locally.
3. **Never on `main`.** Don't push to `main`, merge, rebase someone else's branch, or deploy. Dav merges.
4. **Never the live database.** Don't read, change or delete live data, and don't connect to the live project from
   your computer or tools. Every copy on a computer uses wiz-test (see below). If a task seems to need live data, stop and ask.
5. **Database changes only as migration files.** Add `supabase/migrations/YYYYMMDDHHMMSS_what_it_does.sql`.
   A new function starts closed: if the website calls it, the migration opens it with `grant execute ... to anon,
authenticated` (see [docs/security.md](docs/security.md)). Applying a migration to **any** database, even wiz-test, needs Dav's yes first. Only Dav applies one to live.
   Before **every** operation on a hosted database, even a read, check the project's name and ref first
   (wiz-test is `fjopinlzsdsvwwyapqsk`), and only ever pass that ref to a tool.
6. **No secrets in the repository.** Only publishable keys (`sb_publishable_...`) may appear. Never commit a
   `service_role` or `sb_secret_` key, a password, a bot token or an `.env` file. `npm run check:safety` checks this.
7. **Nothing that costs money** (hosting, a paid plan, a domain, an API) without Dav's yes.
8. **Ask when unsure.** If a task is unclear or would change more than its issue says, comment on the issue and wait.

## Before you open or update a pull request

Run everything GitHub will run:

```bash
npm ci               # install the exact tool versions in package-lock.json
npm run check        # lint, formatting, tests, build and the safety check, in that order
```

Fix formatting with `npm run format`. Add or update a test in `tests/` when you change how something works.

## Every pull request reports

Use `.github/pull_request_template.md`. GitHub checks that the description has all five parts:

1. **Task and assigned agent:** the issue number, and `Assigned agent:` with exactly one name.
2. **Changes made:** what changed, in plain words, and what a buyer, seller or staff member would notice.
3. **Test results:** the result of `npm run check` and anything tested by hand.
4. **Remaining issues:** what is not done or not tested, or "None".
5. **Next recommended action:** the one next step, and who does it.

## Running it on your computer

`npm run dev`, `npm run build` and `npm run preview` always use wiz-test. No setting, `.env` file or command
makes a computer use the live database: anything that tries stops with an error. Only GitHub's deploy workflow
builds the live site. Use made-up data only in wiz-test. See [docs/test-database.md](docs/test-database.md).

## How the code is written

- Plain JavaScript modules. Keep files small and each one about one job. Pages start at `src/<page>/main.js`.
- Every file starts with a comment saying what it is for. Comments explain _why_, in plain English: Dav reads
  every change.
- Only `tools/db-target.js` names the live database. Site code gets the database from `src/config.js`.
- Prettier settings are in `.prettierrc.json` (120 characters a line).

## Words buyers see

- Say items "get shipped". Don't describe how items travel in anything a buyer can read.
- WIZ doesn't guarantee items buyers choose; the shop tells buyers how to check (reviews, return rules).
- No fake reviews or ratings. Buyer reviews show only after staff approve them.
- English and Amharic texts are in `src/shop/words.js`; Dav checks any new Amharic.
