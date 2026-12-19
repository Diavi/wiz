-- Each brand's official store gets its own store on WIZ. WIZ runs these stores; the brand does not.
alter table public.sellers
  add column slug text,
  add column kind text not null default 'shop' check (kind in ('house','official','shop')),
  add column brand text not null default '' check (length(brand) <= 40),
  add column source text not null default '' check (length(source) <= 40),
  add column sort int not null default 0;
update public.sellers set slug = 'wiz', kind = 'house' where is_house;
insert into public.sellers (name, status, is_house, slug, kind, brand, source, sort)
select b.brand || ' official store', 'approved', false,
       trim(both '-' from lower(regexp_replace(b.brand, '[^A-Za-z0-9]+', '-', 'g'))),
       'official', b.brand, b.shop, 0
from (select distinct brand, shop from public.products where brand <> '') b;
update public.sellers set slug = 'store-' || left(id::text, 8) where slug is null;
alter table public.sellers alter column slug set not null;
alter table public.sellers add constraint sellers_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40);
create unique index sellers_slug_key on public.sellers (slug);
update public.products p set seller_id = s.id
from public.sellers s
where s.kind = 'official' and s.brand = p.brand and s.source = p.shop and p.brand <> '';
