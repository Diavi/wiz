# Testing without touching real orders

Every copy of WIZ except the live website uses the **test** database. There is no setting that changes this.

| Where                                                           | Database                                                   | Used for                |
| --------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------- |
| `npm test`                                                      | a pretend database (`tests/mock-supabase.js`)              | automatic checks        |
| `npm run dev`, `npm run build`, `npm run preview` on a computer | the **test** database, `wiz-test` (`fjopinlzsdsvwwyapqsk`) | trying changes by hand  |
| GitHub's checks on a pull request                               | builds for `wiz-test`, tests with the pretend one          | checking every change   |
| the website, built by GitHub's deploy workflow from `main`      | the **live** database, `WIZ` (`bbkzuzbkrxpvgunhigao`)      | real buyers and sellers |

Use **made-up data only** in wiz-test: invented names, phone numbers like `0900 000 001`, no real buyers' details,
photos or messages, and never a copy of the live database.

## How it is enforced

Three locks, each checked by tests in `tests/db-target.test.js` and `tests/vite-config.test.js`:

1. **When the site is built** (`tools/db-target.js`, used by `vite.config.js`). Only GitHub's deploy workflow,
   building `main` of `Diavi/wiz`, makes a live build (`WIZ_DEPLOY_TARGET: live` in `deploy.yml`). Asking for a
   live build anywhere else stops with an error. Every other build uses wiz-test, and these settings stop it:
   - `VITE_SUPABASE_URL` or `VITE_SUPABASE_KEY` that name the live project, in any spelling (capitals, spaces,
     a trailing `/`, without `https://`, inside a longer address);
   - the live key, a secret key (`sb_secret_...`) or a `service_role` key;
   - any address other than wiz-test or a Supabase stack on the same computer (`http://127.0.0.1:54321`);
   - the old `VITE_ALLOW_LIVE_DB` switch, in any form: it no longer exists.
2. **In the browser** (`src/lib/db-guard.js`). A live build only runs at `diavi.github.io`. Opened anywhere else,
   for example with `npm run preview` or from a downloaded folder, the page stops instead of connecting.
3. **On every pull request** (`.github/workflows/checks.yml`). The build check fails if the finished test build
   contains the live address or key, and the safety check fails if code other than `tools/db-target.js` names
   the live database or reads the database settings itself.

Every test copy shows a yellow bar on every page: "TEST copy (wiz-test database). Use made-up names and numbers only."

## Running it on your computer

Nothing to set up: `npm run dev` uses wiz-test by itself. You don't need a `.env` file. The only reason for one
is a Supabase stack on your own computer; see `.env.example`.

## Building wiz-test's tables

wiz-test was created on 20 Dec 2026 and has the first 11 of the migration files so far. The rest are run from
`supabase/migrations/`, oldest first, each one only after Dav's yes. Until all of them are in, some pages
(sign-in, the Seller Centre, messages) won't work on a computer. After that: a few made-up products, shops and a
staff test account (Supabase > Table Editor).

Note: a free Supabase project pauses after a week without use. Open it in Supabase to wake it up.
