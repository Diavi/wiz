# WIZ Market

Shop the world, pay in birr. WIZ Market is an online marketplace for Ethiopia: buyers order from sellers in
Ethiopia and from shops abroad, pay in birr, and track every order with photos.

**Status (20 Dec 2026): live** at https://diavi.github.io/wiz/, built and published from this repository.
Not yet open to buyers: see the launch checklist for what is left. Pages: the shop `/`, the Seller Centre
`/seller.html`, the staff desk `/admin.html`.

## How it is built

- **Website:** plain HTML, CSS and JavaScript (no framework), split into small modules by job.
- **Database, sign-in and photos:** [Supabase](https://supabase.com) (project "WIZ").
- **Build tool:** [Vite](https://vite.dev) joins the modules into small files for phones.
- **Hosting:** GitHub Pages. Every change to the `main` branch goes live by itself (see `.github/workflows/deploy.yml`).

## Folders

```
index.html        the shop (Home, Products, item and store pages, bag, Track, Account)
seller.html       the Seller Centre
admin.html        the staff desk (orders, items, reviews, sellers, settings)
terms.html        terms and privacy
public/           files copied as they are: icons, the app manifest, sw.js, product photos
src/
  config.js       settings you may change: database address, Telegram name, delivery days
  api/            everything that talks to the database, one file per area
  lib/            small shared helpers (page, numbers, photos, order steps)
  shop/           the shop's code, one file per part of the screen
  seller/         the Seller Centre's code
  desk/           the staff desk's code
  styles/         the CSS, one file per area; main.css loads them in order
supabase/
  migrations/     every database change, in date order
  tests/          access_check.sql: checks who can see and change what (changes nothing)
tests/            checks that run in a pretend browser with a pretend database
docs/             launch checklist, pilot test, test database and security notes
```

Each page's code starts at `src/<page>/main.js`. Each part of a page keeps what it remembers in that page's
`state.js`, so there is one place to see everything a page knows.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install        # once: downloads the tools listed in package.json
cp .env.example .env.development.local   # once: then paste the test database's publishable key into it
npm run dev        # opens the site at http://localhost:5173/wiz/ and reloads it when you save a file
```

Your computer uses the **test** database (wiz-test), never the live one. Without `.env.development.local`,
`npm run dev` stops and says what to do. See [docs/test-database.md](docs/test-database.md).

## Working with AI agents

Claude, ChatGPT and Codex work through GitHub Issues and draft pull requests, one agent per task, and Dav merges.
The rules are in [AGENTS.md](AGENTS.md) and the flow in [docs/agent-workflow.md](docs/agent-workflow.md).

## Before you put a change live

```bash
npm run lint       # looks for mistakes in the code
npm test           # opens each page in a pretend browser and checks the main things still work
npm run build      # makes the finished site in dist/
npm run check      # all of the above, plus formatting and the safety check, in one go
```

Then push your branch and open a pull request. GitHub runs the same checks on it. Once Dav merges it into `main`,
GitHub runs them again and publishes the site only if they pass.

## Database changes

Never change tables, rules or functions by hand in the Supabase dashboard. Instead:

1. Add a new file in `supabase/migrations/`, named `YYYYMMDDHHMMSS_what_it_does.sql`.
2. Apply it to the database (Supabase SQL editor, or `supabase db push` with the Supabase CLI).
3. Commit the file with the code that needs it.

That way the folder always shows exactly how the database was built, and it can be rebuilt from scratch.

## Security

- The key in `src/config.js` is Supabase's _publishable_ key. It is meant to be public: the database's own
  rules (row level security) decide what each person may read or change.
- Never put a secret key (`service_role`), password or bot token in this repository.
- Buyers' names and phone numbers are only readable by staff. Sellers see their own order lines without them.

## Launch checklist

See [docs/launch-checklist.md](docs/launch-checklist.md).

## Licence

Copyright (c) 2026 WIZ Market. All rights reserved. The code is public only so GitHub can host the site;
it may not be copied or reused without permission. See [LICENSE](LICENSE).
