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

## Building wiz-test from scratch

Each step that changes wiz-test waits for Dav's yes. None of them touches the live database.

**Before every step:** check in Supabase that the project is **wiz-test** (`fjopinlzsdsvwwyapqsk`), not WIZ. The
files in `supabase/wiz-test/` and `supabase/tests/access_check.sql` also check it themselves, twice: the database
server's own ID (set by Postgres when the server was made, `7720369675150186069`) and the photo address in
settings. If either is wrong they stop and change nothing. If Supabase ever moves wiz-test to a new server, that
ID changes and the files stop: then update it in those files, after checking the project.

1. **Tables and rules:** run every file in `supabase/migrations/`, oldest first, exactly as written. Supabase asks
   for an OK on files that remove old rules (`drop policy`) before adding stricter ones; wiz-test is empty, so
   nothing is lost. (Done on wiz-test: the first 11 files on 20 Dec 2026, the other 9 on 23 Dec 2026.)
2. **Photo address:** tell wiz-test where its own photos live, so sellers can add items with photos:
   ```sql
   update public.settings
   set photo_base = 'https://fjopinlzsdsvwwyapqsk.supabase.co/storage/v1/object/public/photos/' where id = 1;
   ```
3. **Migration list:** run `supabase/wiz-test/fix-history.sql`. It first checks that each file's work really is in
   the database, then adds the files to wiz-test's list of applied migrations, so `supabase db push` knows what's
   in. It keeps the rows already there (and saves a copy of the list first), and it is all-or-nothing.
4. **Test accounts (Dav, in the dashboard):** wiz-test > Authentication > Users > Add user > Create new user, with
   "Auto Confirm User" ticked: `staff@example.com`, `seller@example.com` and `buyer@example.com`. `example.com` is
   reserved for examples, so no real person ever gets mail from wiz-test. Type the passwords yourself; never put
   them in chat or in this repository.
5. **Made-up data:** paste the three accounts' User UIDs into step 2 of `supabase/wiz-test/seed.sql`, then run it.
   It checks each UID belongs to exactly that account and was confirmed, then adds the staff account to the desk,
   an approved "Test Shop" owned by the seller account, the buyer's details and 7 made-up items with a
   placeholder picture. It refuses to run unless this is wiz-test and every account is `@example.com`, it is
   all-or-nothing, and running it twice is safe.
6. **Checks:** run `supabase/tests/access_check.sql` (it undoes everything at the end and stops with a list of any
   line that didn't match) and Supabase's security advisor on wiz-test. Then `npm run dev`, and sign in as each
   test account.

`tests/wiz-test-files.test.js` checks that these files match the migrations.

## The live database and photo_base

`20261223163000_photo_base_from_settings.sql` must also run on the live database, **together with** setting live's
own `photo_base`, or sellers there can't add photos until it is set. That waits for Dav's yes after the pull
request is merged. Until then live keeps working as before.

Note: a free Supabase project pauses after a week without use. Open it in Supabase to wake it up.
