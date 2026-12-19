alter table public.orders add column if not exists kind text not null default 'personal';
alter table public.orders add constraint orders_kind_check check (kind in ('personal','wholesale'));
alter table public.orders add column if not exists buyer_note text not null default '';
alter table public.orders add constraint orders_buyer_note_len check (char_length(buyer_note) <= 500);
