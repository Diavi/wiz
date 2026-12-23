# Pilot test: one order end to end, real phones, Amharic

Do this once before telling buyers about the new site. It takes about an hour.
Write down anything that looks wrong, with a screenshot, and send it to Claude.

**Use the test copy and made-up data only.** Every order, sign-up, review and message in this test goes to the
test database (wiz-test), never the live one. Use invented names and phone numbers like `0900 000 001`, and
no real buyer's or seller's details. The yellow "TEST copy" bar must show at the top of every page; if it
doesn't, stop.

Before you start: all migration files are in wiz-test (see [test-database.md](test-database.md)), and wiz-test has
a few made-up products and a staff test account.

## 0. Open the test copy on your phones

1. On your computer: `npm run dev -- --host`. It prints a "Network" address like `http://192.168.1.20:5173/wiz/`.
2. Connect the phones to the same Wi-Fi as the computer and open that address. Check the yellow bar shows.

## 1. One order, start to finish (made-up buyer)

- [ ] On a phone, pick one item, choose colour and size if it has them.
- [ ] Place the order as a made-up buyer (for example "Test Buyer", `0900 000 001`). Write down the order code.
- [ ] On the test copy's desk (`/wiz/admin.html`, staff test account): set the final price, mark it paid, move it
      through every step with a photo.
- [ ] On Track (on the phone): each step and photo shows, and the times are right.
- [ ] When it says Ready: leave a review of the item, then approve it on the desk. It shows on the item's page.
- [ ] Send one order message from Track, and answer it from the desk.

## 2. Phones

Try the test copy on at least two phones, ideally a cheap Android and an iPhone.

- [ ] Home, Products, an item page, a store page, the bag, checkout, Track and Account all open and look right.
- [ ] Photos load in a few seconds.
- [ ] Add to home screen works (Account > Add WIZ to your phone), and the app opens from the icon.
- [ ] Turn on airplane mode, open the app from the icon: it shows the last saved pages instead of a blank screen.

Speed on mobile data can be checked on the live website by looking only: open pages, don't order, sign up,
review or send messages there.

## 3. Amharic

Ask someone who reads Amharic well (not a translation tool) to check every screen of the test copy with the
language set to አማ.

- [ ] Home, Products, item page (including "Price, delivery and returns"), bag, checkout, Track, Account.
- [ ] The Seller Centre and the terms page.
- [ ] Words that sound strange, too formal, or wrong: write the screen and the better wording.

## Afterwards

Delete the test orders, reviews and messages from wiz-test, or leave them: they are made up and never reach the
live database.
