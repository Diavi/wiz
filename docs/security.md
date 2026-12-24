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
Last run on wiz-test on 24 Dec 2026: all 24 lines passed. The 16 seller-to-seller lines (one pretend seller trying to
reach another's items, orders, messages, details and papers) were added after that run, pass on a local copy, and must
pass on wiz-test before the next deploy.

## Staff accounts

- There is one staff account (the owner). Add staff only in Supabase > Table Editor > admins.
- Use a long password that you don't use anywhere else.
- Supabase > Authentication > Policies: minimum password length 8, letters and digits required.
  (Leaked-password protection needs Supabase's paid Pro plan.)

## Known limits

- An order code works like a ticket: anyone who has it can see that order's progress and price (never the buyer's
  name or phone) and can send a payment number for it. Codes are random, about 28 million possibilities.
