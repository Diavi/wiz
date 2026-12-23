# Testing without touching real orders

There are three places WIZ can run, and each one uses its own data:

| Where                          | Database                                                   | Used for                                       |
| ------------------------------ | ---------------------------------------------------------- | ---------------------------------------------- |
| `npm test` and GitHub's checks | a pretend database (`tests/mock-supabase.js`)              | automatic checks before every change goes live |
| `npm run dev` on your computer | the **test** database, `wiz-test` (`fjopinlzsdsvwwyapqsk`) | trying changes by hand                         |
| the website                    | the **live** database, `WIZ` (`bbkzuzbkrxpvgunhigao`)      | real buyers and sellers                        |

The rules are in `src/lib/db-target.js`, and `tests/db-target.test.js` checks them:

- The website always uses the live database. It ignores any `.env` file.
- `npm run dev` uses the database in `.env.development.local`. If that file is missing, or points at the live
  database, `npm run dev` **stops with a message** instead of starting. It never falls back to live by itself.
- Only to use live data on purpose (real orders!), add `VITE_ALLOW_LIVE_DB=yes` to `.env.development.local`.
  The pages then show a red bar on every page. Only Dav decides this.

## Pointing your computer at wiz-test (once per folder)

1. Copy `.env.example` to `.env.development.local` in the same folder. It already has wiz-test's address.
2. In Supabase, open **wiz-test > Project Settings > API Keys** and copy the **publishable** key
   (it starts with `sb_publishable_`). Paste it after `VITE_SUPABASE_KEY=`. Never use a secret or `service_role` key.
3. Run `npm run dev`. `.gitignore` keeps `.env.development.local` off GitHub.

Each worktree or folder (`main`, `codex`, `claude`, `gemini`) needs its own copy of `.env.development.local`.

## Building wiz-test's tables

wiz-test was created on 20 Dec 2026 and has the first 11 of the migration files so far. The rest are run from
`supabase/migrations/`, oldest first, each one only after Dav's yes. Until all of them are in, some pages
(sign-in, the Seller Centre, messages) won't work on your computer. After that: a few test products and a staff
account (Supabase > Table Editor), never copies of real buyers.

Note: a free Supabase project pauses after a week without use. Open it in Supabase to wake it up.
