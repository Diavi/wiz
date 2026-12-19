-- Lock database helpers that only the database itself should run.
-- Before this, anyone could ask the website's API to run them (Supabase security advisor warning 0028/0029).

-- 1. rls_auto_enable: Supabase's own helper that turns on row level security for every new table.
--    It runs by itself when a table is created, so no person or page needs the right to call it.
--    (It only exists on projects where Supabase added it, hence the check.)
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- 2. orders_stamp: runs by itself whenever an order is saved (it records when each step happened).
revoke execute on function public.orders_stamp() from public, anon, authenticated;

-- 3. submit_product_review: buyers still use it (signed in or not), but it no longer has the
--    catch-all "everyone" right that every other function had removed.
revoke execute on function public.submit_product_review(text, bigint, integer, text, text, text) from public;
grant execute on function public.submit_product_review(text, bigint, integer, text, text, text) to anon, authenticated;
