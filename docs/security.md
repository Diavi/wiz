# Who can see and change what

The database decides, not the website: these rules hold even for someone who reads every line of the code.

| Who                       | Can                                                                                                                                                          | Cannot                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Anyone (not signed in)    | see approved items and shops, place an order, track an order by its code (no name, phone or city), send a payment number for an order that has a final price | read orders, buyers' details, sellers' details, staff list, messages or unapproved reviews; change any price or setting |
| A signed-in buyer         | everything above, plus see their own orders and details, and message about their own orders                                                                  | see anyone else's orders, details or messages                                                                           |
| A seller                  | add and change their own items (each change waits for staff), see their own order lines (no buyer name or phone), mark them ready                            | see or change another shop's items, orders, messages, details or papers; see buyers' details; approve anything          |
| Staff (the `admins` list) | everything on the desk                                                                                                                                       | add staff from the website: staff are added only in the Supabase dashboard                                              |

These rules are checked by `supabase/tests/access_check.sql`, on the **test database (wiz-test) only**, never on live.
It refuses to run anywhere else, and changes nothing: everything is undone at the end. Each line says what
should happen, permission denials are kept apart from unexpected errors, and it stops with a list of any line
that didn't match. Because the test database is built from the same migration files, what passes there holds
for live too.
Last run on wiz-test on 24 Dec 2026, with `20261224180000_security_hardening.sql` in: all 53 lines passed. With
`20261224190000_security_review_fixes.sql` the check has 61 lines; they passed on a local copy built from the
migration files, and wait for that file to be on wiz-test. Run it again after any change to the migrations, and
before each deploy.

`supabase/tests/concurrency_check.sh` checks what happens when two people act at the same moment (8 orders from one
phone at once; staff hiding an item while the seller presses Show, and the seller's Show must be refused). It needs
several database connections at once, so it runs only on a disposable local copy on your computer. Before it
changes anything it checks, inside the database, that it isn't a hosted Supabase project and that the photo
address is the test one; it deletes only the made-up rows it added.

## Supabase's security check (Advisors > Security)

Checked on 24 Dec 2026 on wiz-test and live: both show the same 32 warnings. None is a hole on its own.

| Warning                                            | How many | Why it is expected                                                                                                                                                                                                                                                         |
| -------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitors (not signed in) can run a function (0028) | 9        | These are the shop's visitor steps: `place_order`, `track`, `submit_pay_ref`, `submit_review`, `submit_product_review`, `order_products`, `list_reviews`, `product_ratings`, `product_reviews_of`. Prices come from the database, and `track` never shows a name or phone. |
| Signed-in users can run a function (0029)          | 22       | The same 9, plus 13 signed-in steps (Seller Centre, messages, my orders). Each one checks who is asking; the access check proves it. `is_admin` and `owns_order` only answer about the person asking.                                                                      |
| Leaked-password protection is off                  | 1        | Needs Supabase's paid Pro plan: Dav's choice. Until then, use the free password rules below.                                                                                                                                                                               |

Three real gaps turned up while checking, closed in `20261224180000_security_hardening.sql` (issue #5):

1. **New functions start closed.** Postgres and Supabase used to give every new function to visitors. Now a
   migration that adds a function the website calls must open it on purpose:
   `grant execute on function public.name(args) to anon, authenticated;` (or only `authenticated`).
2. **Staff's Hide sticks.** When staff hides an item on the desk, the seller can no longer show it again.
3. **A limit on orders.** One phone number can place at most 5 orders in an hour.

ChatGPT's review of PR #6 led to `20261224190000_security_review_fixes.sql`:

4. **At the same moment.** Orders from one phone number wait in line, so 8 sent at once still save only 5. The
   seller's Show waits for a Hide that staff is saving, so staff wins.
5. **Items hidden before the fix.** Every seller item that was hidden counts as hidden by staff. If a seller had
   paused it themselves, staff can show it again on the desk.
6. **The payment number.** The website keeps the first number a buyer sends; a second one is refused. A buyer who
   typed it wrong messages WIZ, and staff correct it on the desk (the Transaction no. box on the order, then Save).
   Track shows only the last 4 characters.
7. **Longer, unguessable order codes.** New codes have 8 characters (about 850 billion possibilities), from the
   server's secure random source. Old 5-character codes still work.

The Supabase warnings stay listed after this, because the 31 functions are still meant to be called.

## Staff accounts

- There is one staff account (the owner). Add staff only in Supabase > Table Editor > admins.
- Use a long password that you don't use anywhere else.
- Supabase > Authentication > Policies: minimum password length 8, letters and digits required.
  (Leaked-password protection needs Supabase's paid Pro plan.)

## Known limits

- An order code works like a ticket: anyone who has it can see that order's progress and price (never the buyer's
  name or phone) and can send the first payment number for it. New codes are securely random, 8 characters.
- The order limit is per phone number: someone who types a new number each time gets past it. A "prove you're human"
  check would stop that (later).
- Later (issue #5): a rejected seller can apply again (staff still approves); move `is_admin` and `owns_order` out of
  the website's API to quiet two warnings.
