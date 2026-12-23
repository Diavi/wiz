-- Seller photos: check them against THIS database's own photo address, kept in settings.photo_base,
-- instead of the live project's address that 20261217053806 and 20261218045815 wrote into seller_save_product.
-- The function is otherwise the same as in 20261218045815.
--
-- photo_base starts empty, so seller photo uploads stop with a clear message until it is set. Set it in the
-- same go as running this file, with that database's own address (see docs/test-database.md):
--   update public.settings set photo_base = 'https://<project ref>.supabase.co/storage/v1/object/public/photos/' where id = 1;
-- On the live database, this file and that line wait for Dav's yes.

-- 1. Each database's own address of the public "photos" folder. Anyone may read it (it's in every photo's address).
alter table public.settings add column photo_base text
  check (photo_base is null or photo_base ~ '^https?://[a-z0-9.:-]+/storage/v1/object/public/photos/$');

-- 2. The same function, reading the address from settings. create or replace keeps who may run it.
create or replace function public.seller_save_product(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $function$
declare uid uuid := (select auth.uid()); st public.sellers; pid bigint := nullif(p->>'id','')::bigint;
  v_en text := btrim(coalesce(p->>'en','')); v_am text := btrim(coalesce(p->>'am',''));
  v_birr numeric := nullif(p->>'birr','')::numeric; v_cat text := coalesce(p->>'cat','');
  v_img text := btrim(coalesce(p->>'img','')); v_colors jsonb := coalesce(p->'colors','[]'::jsonb); v_sizes jsonb := coalesce(p->'sizes','[]'::jsonb);
  v_ws boolean := coalesce((p->>'wholesale')::boolean, true);
  v_days numeric := nullif(p->>'days','')::numeric;
  prefix text;
  base text := (select s.photo_base from public.settings s where s.id = 1);
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select s.* into st from public.sellers s join public.seller_accounts a on a.seller_id = s.id where a.owner = uid;
  if not found then raise exception 'Apply to sell first'; end if;
  if st.status <> 'approved' then raise exception 'You can add items once your shop is approved'; end if;
  if char_length(v_en) < 3 or char_length(v_en) > 120 or char_length(v_am) > 120 then raise exception 'Item name: 3 to 120 letters'; end if;
  if v_birr is null or round(v_birr) < 1 or v_birr > 10000000 then raise exception 'Please check the price'; end if;
  if v_days is null or round(v_days) not between 1 and 60 then raise exception 'Please type the delivery days (1 to 60)'; end if;
  if v_cat not in ('dress','set','sleep','beauty','bag','shoes','sport','other') then raise exception 'Please pick a category'; end if;
  if base is null then raise exception 'Photo uploads are not set up yet (settings.photo_base)'; end if;
  prefix := base || 'sellers/' || uid::text || '/';
  if left(v_img, char_length(prefix)) <> prefix or v_img like '%..%' then raise exception 'Please add a photo of the item'; end if;
  if jsonb_typeof(v_colors) <> 'array' or jsonb_typeof(v_sizes) <> 'array' or jsonb_array_length(v_colors) > 20 or jsonb_array_length(v_sizes) > 20
     or exists (select 1 from jsonb_array_elements(v_colors || v_sizes) e where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 30)
  then raise exception 'Please check the colours and sizes'; end if;
  if pid is null then
    if (select count(*) from public.products where seller_id = st.id) >= 300 then raise exception 'You have the most items allowed for now'; end if;
    insert into public.products (seller_id, market, shop, store, brand, en, am, price, birr, size, cat, img, link, colors, sizes, soldout, photos, active, review, sort, wholesale, days)
    values (st.id, 'et', 'WIZ seller', st.name, '', v_en, v_am, 0, round(v_birr), 's', v_cat, v_img, '', v_colors, v_sizes, '[]', false, true, 'pending', 1000, v_ws, round(v_days))
    returning id into pid;
  else
    update public.products set en = v_en, am = v_am, price = 0, birr = round(v_birr),
      cat = v_cat, img = v_img, colors = v_colors, sizes = v_sizes, wholesale = v_ws, days = round(v_days),
      store = st.name, review = 'pending', review_note = ''
    where id = pid and seller_id = st.id;
    if not found then raise exception 'Item not found'; end if;
  end if;
  return pid;
end $function$;
