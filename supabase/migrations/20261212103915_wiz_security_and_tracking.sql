create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.photos enable row level security;

-- admins: staff can see the staff list; changes only from the Supabase dashboard
create policy admins_read on public.admins for select to authenticated using ((select public.is_admin()));

-- settings: everyone reads prices; only staff change them
create policy settings_read on public.settings for select to anon, authenticated using (true);
create policy settings_update on public.settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- orders: buyers can only place a new, unconfirmed order; they cannot read others' orders
create policy orders_insert on public.orders for insert to anon, authenticated
  with check (step = 0 and final_price is null and deposit_paid = false and note = '' and seller_id is null);
create policy orders_staff_read on public.orders for select to authenticated using ((select public.is_admin()));
create policy orders_staff_update on public.orders for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy orders_staff_delete on public.orders for delete to authenticated using ((select public.is_admin()));

-- photos: staff only (buyers see them through the tracker below)
create policy photos_staff_all on public.photos for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Tracker: given an order code, show its progress without the buyer's name or phone
create or replace function public.track(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$$;
revoke all on function public.track(text) from public;
grant execute on function public.track(text) to anon, authenticated;

-- Photo storage: anyone with the link can view; only staff upload or delete
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy photos_bucket_staff_insert on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (select public.is_admin()));
create policy photos_bucket_staff_delete on storage.objects for delete to authenticated using (bucket_id = 'photos' and (select public.is_admin()));
