create table public.reviews (
  id bigint generated always as identity primary key,
  code text not null unique references public.orders(code) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 300),
  name text not null default '' check (char_length(name) <= 40),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
revoke all on public.reviews from anon;
create policy reviews_staff_select on public.reviews for select to authenticated using ((select public.is_admin()));
create policy reviews_staff_update on public.reviews for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy reviews_staff_delete on public.reviews for delete to authenticated using ((select public.is_admin()));

-- Buyers can review only a delivered order (step 4), once it is approved it is locked.
create or replace function public.submit_review(p_code text, p_stars int, p_body text, p_name text)
returns void language plpgsql security definer set search_path to '' as $$
declare c text := upper(trim(p_code)); r public.reviews;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Bad stars'; end if;
  if not exists (select 1 from public.orders o where o.code = c and o.step = 4) then raise exception 'Not allowed'; end if;
  select * into r from public.reviews where code = c;
  if found and r.approved then raise exception 'Already published'; end if;
  insert into public.reviews (code, stars, body, name)
  values (c, p_stars, left(coalesce(trim(p_body), ''), 300), left(coalesce(trim(p_name), ''), 40))
  on conflict (code) do update set stars = excluded.stars, body = excluded.body, name = excluded.name, approved = false, created_at = now();
end $$;

-- Public list: approved reviews only, newest 40, with the shops of that order. No phone or code.
create or replace function public.list_reviews()
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
    select jsonb_build_object('stars', r.stars, 'body', r.body, 'name', r.name, 'created_at', r.created_at,
      'shops', (select coalesce(jsonb_agg(distinct i->>'shop'), '[]') from jsonb_array_elements(o.items) i)) x
    from public.reviews r join public.orders o on o.code = r.code
    where r.approved order by r.created_at desc limit 40) s;
$$;

create or replace function public.track(p_code text)
returns jsonb language sql stable security definer set search_path to '' as $function$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'estimate', o.estimate, 'deposit_paid', o.deposit_paid, 'pay_ref', o.pay_ref,
    'step_times', o.step_times, 'updated_at', greatest(o.updated_at, (select max(p.created_at) from public.photos p where p.code = o.code)),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code),
    'review', (select jsonb_build_object('stars', r.stars, 'approved', r.approved) from public.reviews r where r.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$function$;

revoke all on function public.submit_review(text,int,text,text) from public;
revoke all on function public.list_reviews() from public;
grant execute on function public.submit_review(text,int,text,text) to anon, authenticated;
grant execute on function public.list_reviews() to anon, authenticated;
