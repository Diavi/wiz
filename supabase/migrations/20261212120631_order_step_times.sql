alter table public.orders add column if not exists step_times jsonb not null default '{}'::jsonb;
alter table public.orders add column if not exists updated_at timestamptz not null default now();
update public.orders set step_times = jsonb_build_object('0', created_at) || step_times where not step_times ? '0';

create or replace function public.orders_stamp() returns trigger language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' then
    new.step_times := jsonb_build_object('0', now());
    new.updated_at := now();
  else
    if new.step is distinct from old.step then
      new.step_times := coalesce(old.step_times, '{}'::jsonb) || jsonb_build_object(new.step::text, now());
    else
      new.step_times := old.step_times;
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists orders_stamp on public.orders;
create trigger orders_stamp before insert or update on public.orders for each row execute function public.orders_stamp();

create or replace function public.track(p_code text)
 returns jsonb language sql stable security definer set search_path to ''
as $function$
  select jsonb_build_object(
    'code', o.code, 'market', o.market, 'item_count', o.item_count, 'created_at', o.created_at,
    'step', o.step, 'final_price', o.final_price, 'note', o.note,
    'estimate', o.estimate, 'deposit_paid', o.deposit_paid,
    'step_times', o.step_times, 'updated_at', greatest(o.updated_at, (select max(p.created_at) from public.photos p where p.code = o.code)),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('shop', i->>'shop', 'qty', (i->>'qty')::int)), '[]') from jsonb_array_elements(o.items) i),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'step', p.step, 'path', p.path) order by p.created_at), '[]') from public.photos p where p.code = o.code)
  )
  from public.orders o where o.code = upper(trim(p_code));
$function$;
