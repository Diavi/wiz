# Testing without touching real orders

There are three places WIZ can run, and each one uses its own data:

| Where | Database | Used for |
|---|---|---|
| `npm test` | a pretend database (`tests/mock-supabase.js`) | automatic checks before every change goes live |
| `npm run dev` on your computer | the **test** database, once set up (below) | trying changes by hand |
| the website | the **live** database | real buyers and sellers |

Until the test database is set up, `npm run dev` uses the live database and every page shows a red bar saying so.

## Setting up the test database (once)

1. Create a second, free Supabase project called `wiz-test` (Supabase's free plan allows two projects).
2. Build its tables from this repository: run every file in `supabase/migrations/`, oldest first
   (Supabase CLI: `supabase link --project-ref <test project ref>` then `supabase db push`).
3. Copy `.env.example` to `.env.development.local` and fill in the test project's address and publishable key.
   This file stays on your computer: `.gitignore` keeps it out of GitHub.
4. Run `npm run dev`. The red bar is gone, and orders you place go to the test database.
5. Add a few test products and a staff account in the test project (Supabase > Table Editor).

Note: a free Supabase project pauses after a week without use. Open it in Supabase to wake it up.
