# Launch checklist

Where things stand on 20 Dec 2026. [x] is done, [ ] is still to do.

## Code and hosting

- [x] Repository `Diavi/wiz` created, code uploaded, automatic checks pass on every change.
- [x] All-rights-reserved licence added.
- [x] Review finished (Dav, with a second AI).
- [x] Repository made public (Settings > General > Change visibility).
- [x] Settings > Pages > Source: **GitHub Actions**. This is the step that puts the new version live.
- [x] https://diavi.github.io/wiz/ checked: it shows the new version, on a phone too.
- [x] Old `wiz` folder removed from the portfolio repository (Diavi.github.io).

## Database and security

- [x] All database changes saved in `supabase/migrations/` and checked against the live database.
- [x] Internal helpers locked (`20261220033652_lock_internal_functions.sql`, applied 20 Dec).
- [x] Access check passed (see [security.md](security.md)).
- [ ] Supabase > Authentication > Policies: minimum password length 8, letters and digits required.
- [ ] A test database for trying changes: wiz-test created 20 Dec, 11 of the migration files in so far
      (see [test-database.md](test-database.md)).
- [ ] Hosting for the public launch: GitHub Pages is for now; choosing commercial hosting is Dav's decision.

## Running the shop

- [ ] Desk > Prices and markets: how buyers pay (and the QR picture), and the next shipment date.
- [ ] `src/config.js`: DELIVERY_DAYS matches how long shipping really takes.
- [ ] Pilot test on the test copy with made-up data: one order end to end, two phones, an Amharic reader
      (see [pilot-test.md](pilot-test.md)).
- [ ] A few prices checked against Addis shops.
- [ ] Decide: does the item price include delivery inside Addis, or is there a delivery fee? Then say so in the shop.

## Later

- [ ] Own email sender (needs a domain), then turn "Confirm email" back on in Supabase.
- [ ] Telegram order alerts (bot token goes only in Supabase Vault).
- [ ] Paying sellers, Chapa payments (needs a trade licence and TIN), own domain.
