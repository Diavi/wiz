# Launch checklist

## Code and hosting
- [ ] Repository `wiz` created on GitHub, and the Claude GitHub App given access to it.
- [ ] Settings > Pages > Source: **GitHub Actions**.
- [ ] First deploy finished (Actions tab shows a green tick) and https://diavi.github.io/wiz/ shows the new version.
- [ ] Shop, Track, Account, Seller Centre and desk checked on a phone.
- [ ] Old `wiz` folder removed from the portfolio repository (Diavi.github.io).

## Database
- [x] `20261220033652_lock_internal_functions.sql` applied (Dec 20), and the Supabase security advisor rechecked.
- [ ] Supabase > Authentication > Policies (Password): minimum length 8, and require letters and digits.
      (Leaked-password protection needs Supabase's paid Pro plan.)
- [ ] Use a strong password for every staff account.

## Running the shop
- [ ] Desk > Prices and markets: how buyers pay (and the QR picture), and the next shipment date.
- [ ] `src/config.js`: DELIVERY_DAYS matches how long shipping really takes.
- [ ] One real small order placed end to end: order, price, payment, every step with a photo, a review.
- [ ] A few prices checked against Addis shops.
- [ ] An Amharic speaker has read every screen.

## Later
- [ ] Own email sender (needs a domain), then turn "Confirm email" back on in Supabase.
- [ ] Telegram order alerts (bot token goes only in Supabase Vault).
- [ ] Paying sellers, Chapa payments (needs a trade licence and TIN), own domain.
