-- 1) Newer Supabase projects do not grant table privileges in `public` automatically.
--    RLS (0002) still decides which rows each user can see; these grants only open the door.
-- 2) Remove apply_stock_delta(): it executed caller-supplied SQL as the function owner.
--    Stock movements are now done inline in the trigger functions.
-- Safe to run on a database that already has 0001-0004 applied.

-- ---------- stock triggers without dynamic SQL ----------
create or replace function on_po_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; dir int := 0;
begin
  if new.status = 'received' and old.status <> 'received' then dir := 1;
  elsif old.status = 'received' and new.status <> 'received' then dir := -1;
  end if;
  if dir <> 0 then
    for r in
      select product_id, sum(quantity)::int as q
        from purchase_order_items where purchase_order_id = new.id group by product_id
    loop
      update products set stock_qty = stock_qty + dir * r.q where id = r.product_id;
    end loop;
  end if;
  return new;
end $$;

create or replace function on_so_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  dir int := 0;
  was boolean := old.status in ('shipped', 'delivered');
  will boolean := new.status in ('shipped', 'delivered');
begin
  if will and not was then dir := -1;
  elsif was and not will then dir := 1;
  end if;
  if dir <> 0 then
    for r in
      select product_id, sum(quantity)::int as q
        from sales_order_items where sales_order_id = new.id group by product_id
    loop
      update products set stock_qty = stock_qty + dir * r.q where id = r.product_id;
    end loop;
  end if;
  return new;
end $$;

drop function if exists apply_stock_delta(text, uuid, int);

-- ---------- table / sequence privileges ----------
grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- ---------- function execution: signed-in users only ----------
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
