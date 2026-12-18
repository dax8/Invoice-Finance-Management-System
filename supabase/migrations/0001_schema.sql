-- IMA tech: import (suppliers -> us) and wholesale (us -> customers) of
-- air conditioners, televisions and refrigerators. All amounts are in EUR.

create extension if not exists pgcrypto;

-- ---------- enums ----------
create type user_role as enum ('admin', 'customer', 'supplier');
create type product_category as enum ('air_conditioner', 'television', 'refrigerator');
create type po_status as enum ('draft', 'ordered', 'confirmed', 'shipped', 'in_customs', 'received', 'cancelled');
create type shipment_status as enum ('preparing', 'in_transit', 'at_customs', 'cleared', 'delivered');
create type so_status as enum ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled');
create type payment_method as enum ('bank_transfer', 'cash', 'card', 'other');

create sequence po_seq;
create sequence so_seq;
create sequence inv_seq;

-- ---------- master data ----------
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  country text,
  contact_name text,
  email text,
  phone text,
  payment_terms_days int not null default 30,
  created_at timestamptz not null default now()
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  tax_id text,
  email text,
  phone text,
  address text,
  city text,
  payment_terms_days int not null default 30,
  credit_limit numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role user_role not null default 'customer',
  customer_id uuid references customers (id),
  supplier_id uuid references suppliers (id),
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  category product_category not null,
  supplier_id uuid not null references suppliers (id),
  purchase_price numeric(14,2) not null check (purchase_price >= 0),
  sale_price numeric(14,2) not null check (sale_price >= 0),
  stock_qty int not null default 0 check (stock_qty >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- purchasing / import ----------
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('PO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('po_seq')::text, 5, '0')),
  supplier_id uuid not null references suppliers (id),
  status po_status not null default 'draft',
  order_date date not null default current_date,
  expected_date date,
  total numeric(14,2) not null default 0,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders (id) on delete cascade,
  product_id uuid not null references products (id),
  quantity int not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) generated always as (quantity * unit_price) stored
);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders (id) on delete cascade,
  status shipment_status not null default 'preparing',
  carrier text,
  tracking_number text,
  container_no text,
  port_of_origin text,
  etd date,
  eta date,
  freight_cost numeric(14,2) not null default 0,
  customs_cost numeric(14,2) not null default 0,
  customs_cleared_at date,
  delivered_at date,
  notes text,
  created_at timestamptz not null default now()
);

create table supplier_payments (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders (id),
  amount numeric(14,2) not null check (amount > 0),
  paid_at date not null default current_date,
  method payment_method not null default 'bank_transfer',
  reference text,
  created_at timestamptz not null default now()
);

-- ---------- sales ----------
create table sales_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('SO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('so_seq')::text, 5, '0')),
  customer_id uuid not null references customers (id),
  status so_status not null default 'pending',
  order_date date not null default current_date,
  total numeric(14,2) not null default 0,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table sales_order_items (
  id uuid primary key default gen_random_uuid(),
  sales_order_id uuid not null references sales_orders (id) on delete cascade,
  product_id uuid not null references products (id),
  quantity int not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) generated always as (quantity * unit_price) stored
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('inv_seq')::text, 5, '0')),
  sales_order_id uuid not null unique references sales_orders (id),
  customer_id uuid not null references customers (id),
  issue_date date not null default current_date,
  due_date date not null,
  total numeric(14,2) not null check (total >= 0),
  created_at timestamptz not null default now()
);

-- A customer may report a payment (confirmed = false); an admin confirms it.
create table customer_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices (id),
  amount numeric(14,2) not null check (amount > 0),
  paid_at date not null default current_date,
  method payment_method not null default 'bank_transfer',
  reference text,
  confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create index on products (supplier_id);
create index on purchase_orders (supplier_id);
create index on purchase_order_items (purchase_order_id);
create index on shipments (purchase_order_id);
create index on supplier_payments (purchase_order_id);
create index on sales_orders (customer_id);
create index on sales_order_items (sales_order_id);
create index on invoices (customer_id);
create index on customer_payments (invoice_id);

-- ---------- helper functions (used by RLS) ----------
create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from profiles where id = auth.uid()), false)
$$;

create function current_role_name() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create function my_customer_id() returns uuid
language sql stable security definer set search_path = public as $$
  select customer_id from profiles where id = auth.uid()
$$;

create function my_supplier_id() returns uuid
language sql stable security definer set search_path = public as $$
  select supplier_id from profiles where id = auth.uid()
$$;

-- ---------- profile on signup ----------
-- Role and party are read from app_metadata, which only the service role can set.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role, customer_id, supplier_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'customer')::user_role,
    nullif(new.raw_app_meta_data ->> 'customer_id', '')::uuid,
    nullif(new.raw_app_meta_data ->> 'supplier_id', '')::uuid
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- totals ----------
create function refresh_po_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.purchase_order_id, old.purchase_order_id);
begin
  update purchase_orders
     set total = coalesce((select sum(line_total) from purchase_order_items where purchase_order_id = pid), 0)
   where id = pid;
  return null;
end $$;

create trigger po_items_total
  after insert or update or delete on purchase_order_items
  for each row execute function refresh_po_total();

create function refresh_so_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid uuid := coalesce(new.sales_order_id, old.sales_order_id);
begin
  update sales_orders
     set total = coalesce((select sum(line_total) from sales_order_items where sales_order_id = sid), 0)
   where id = sid;
  return null;
end $$;

create trigger so_items_total
  after insert or update or delete on sales_order_items
  for each row execute function refresh_so_total();

-- Customers can never choose their own price: it always comes from the catalog.
create function enforce_sales_item_price() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    select sale_price into new.unit_price from products where id = new.product_id and active;
    if new.unit_price is null then
      raise exception 'product not available';
    end if;
  end if;
  return new;
end $$;

create trigger so_items_price
  before insert or update on sales_order_items
  for each row execute function enforce_sales_item_price();

-- ---------- stock ----------
-- Goods enter stock when a purchase order is 'received' and leave it when a
-- sales order is 'shipped' / 'delivered'. Moving out of that state reverses it.
create function apply_stock_delta(p_items_sql text, p_id uuid, p_sign int) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in execute p_items_sql using p_id loop
    update products set stock_qty = stock_qty + p_sign * r.q where id = r.product_id;
  end loop;
end $$;

create function on_po_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare was boolean := old.status = 'received'; will boolean := new.status = 'received';
begin
  if will and not was then
    perform apply_stock_delta('select product_id, sum(quantity)::int as q from purchase_order_items where purchase_order_id = $1 group by product_id', new.id, 1);
  elsif was and not will then
    perform apply_stock_delta('select product_id, sum(quantity)::int as q from purchase_order_items where purchase_order_id = $1 group by product_id', new.id, -1);
  end if;
  return new;
end $$;

create trigger po_status_stock
  after update of status on purchase_orders
  for each row execute function on_po_status_change();

create function on_so_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare was boolean := old.status in ('shipped', 'delivered'); will boolean := new.status in ('shipped', 'delivered');
begin
  if will and not was then
    perform apply_stock_delta('select product_id, sum(quantity)::int as q from sales_order_items where sales_order_id = $1 group by product_id', new.id, -1);
  elsif was and not will then
    perform apply_stock_delta('select product_id, sum(quantity)::int as q from sales_order_items where sales_order_id = $1 group by product_id', new.id, 1);
  end if;
  return new;
end $$;

create trigger so_status_stock
  after update of status on sales_orders
  for each row execute function on_so_status_change();

-- Suppliers may only move their order ordered -> confirmed -> shipped.
create function supplier_set_po_status(po_id uuid, new_status po_status) returns void
language plpgsql security definer set search_path = public as $$
declare cur po_status; sid uuid;
begin
  select status, supplier_id into cur, sid from purchase_orders where id = po_id;
  if sid is null or sid is distinct from my_supplier_id() then
    raise exception 'forbidden';
  end if;
  if not ((cur = 'ordered' and new_status = 'confirmed') or (cur = 'confirmed' and new_status = 'shipped')) then
    raise exception 'invalid status transition';
  end if;
  update purchase_orders set status = new_status where id = po_id;
end $$;

-- ---------- reporting views ----------
create view purchase_order_overview with (security_invoker = true) as
select po.*,
       s.name as supplier_name,
       coalesce(p.paid, 0) as paid,
       po.total - coalesce(p.paid, 0) as balance
  from purchase_orders po
  join suppliers s on s.id = po.supplier_id
  left join (select purchase_order_id, sum(amount) as paid from supplier_payments group by purchase_order_id) p
    on p.purchase_order_id = po.id;

-- Only confirmed customer payments count towards the paid amount.
create view invoice_overview with (security_invoker = true) as
select i.*,
       c.name as customer_name,
       so.number as order_number,
       coalesce(p.paid, 0) as paid,
       i.total - coalesce(p.paid, 0) as balance,
       case
         when i.total - coalesce(p.paid, 0) <= 0 then 'paid'
         when i.due_date < current_date then 'overdue'
         when coalesce(p.paid, 0) > 0 then 'partial'
         else 'unpaid'
       end as status
  from invoices i
  join customers c on c.id = i.customer_id
  join sales_orders so on so.id = i.sales_order_id
  left join (select invoice_id, sum(amount) as paid from customer_payments where confirmed group by invoice_id) p
    on p.invoice_id = i.id;

create view customer_balances with (security_invoker = true) as
select c.id as customer_id,
       c.name,
       coalesce(sum(io.total), 0) as invoiced,
       coalesce(sum(io.paid), 0) as paid,
       coalesce(sum(io.balance), 0) as outstanding,
       coalesce(sum(io.balance) filter (where io.status = 'overdue'), 0) as overdue
  from customers c
  left join invoice_overview io on io.customer_id = c.id
 group by c.id, c.name;

create view supplier_balances with (security_invoker = true) as
select s.id as supplier_id,
       s.name,
       coalesce(o.ordered, 0) as ordered,
       coalesce(p.paid, 0) as paid,
       coalesce(o.ordered, 0) - coalesce(p.paid, 0) as owed
  from suppliers s
  left join (
    select supplier_id, sum(total) as ordered
      from purchase_orders
     where status not in ('draft', 'cancelled')
     group by supplier_id
  ) o on o.supplier_id = s.id
  left join (
    select po.supplier_id, sum(sp.amount) as paid
      from supplier_payments sp
      join purchase_orders po on po.id = sp.purchase_order_id
     group by po.supplier_id
  ) p on p.supplier_id = s.id;

-- Customer-facing catalog: no purchase prices. Runs as owner, filters by role itself.
create view product_catalog as
select p.id, p.sku, p.name, p.category, s.name as brand, p.sale_price, p.stock_qty
  from products p
  join suppliers s on s.id = p.supplier_id
 where p.active
   and (is_admin() or current_role_name() = 'customer');

revoke all on product_catalog from anon;
grant select on product_catalog to authenticated;
grant usage on sequence po_seq, so_seq, inv_seq to authenticated;
