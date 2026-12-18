-- Row level security. admin: everything. customer: only own rows.
-- supplier: only own purchase orders, shipments and payments.

alter table profiles enable row level security;
alter table suppliers enable row level security;
alter table customers enable row level security;
alter table products enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_items enable row level security;
alter table shipments enable row level security;
alter table supplier_payments enable row level security;
alter table sales_orders enable row level security;
alter table sales_order_items enable row level security;
alter table invoices enable row level security;
alter table customer_payments enable row level security;

-- admin: full access everywhere
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','suppliers','customers','products','purchase_orders','purchase_order_items',
    'shipments','supplier_payments','sales_orders','sales_order_items','invoices','customer_payments'
  ] loop
    execute format('create policy "admin all" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- profiles
create policy "read own profile" on profiles for select to authenticated using (id = auth.uid());

-- suppliers / customers: see only yourself
create policy "supplier reads self" on suppliers for select to authenticated using (id = my_supplier_id());
create policy "customer reads self" on customers for select to authenticated using (id = my_customer_id());

-- products: suppliers see their own products (customers use the product_catalog view)
create policy "supplier reads own products" on products for select to authenticated using (supplier_id = my_supplier_id());

-- purchase orders (supplier side)
create policy "supplier reads own pos" on purchase_orders for select to authenticated
  using (supplier_id = my_supplier_id() and status <> 'draft');

create policy "supplier reads own po items" on purchase_order_items for select to authenticated
  using (exists (select 1 from purchase_orders po
                  where po.id = purchase_order_id and po.supplier_id = my_supplier_id() and po.status <> 'draft'));

create policy "supplier reads shipments" on shipments for select to authenticated
  using (exists (select 1 from purchase_orders po where po.id = purchase_order_id and po.supplier_id = my_supplier_id()));
create policy "supplier inserts shipments" on shipments for insert to authenticated
  with check (exists (select 1 from purchase_orders po where po.id = purchase_order_id and po.supplier_id = my_supplier_id()));
create policy "supplier updates shipments" on shipments for update to authenticated
  using (exists (select 1 from purchase_orders po where po.id = purchase_order_id and po.supplier_id = my_supplier_id()))
  with check (exists (select 1 from purchase_orders po where po.id = purchase_order_id and po.supplier_id = my_supplier_id()));

create policy "supplier reads own payments" on supplier_payments for select to authenticated
  using (exists (select 1 from purchase_orders po where po.id = purchase_order_id and po.supplier_id = my_supplier_id()));

-- sales orders (customer side)
create policy "customer reads own orders" on sales_orders for select to authenticated
  using (customer_id = my_customer_id());
create policy "customer creates own orders" on sales_orders for insert to authenticated
  with check (customer_id = my_customer_id() and status = 'pending');
create policy "customer cancels own pending orders" on sales_orders for update to authenticated
  using (customer_id = my_customer_id() and status = 'pending')
  with check (customer_id = my_customer_id() and status in ('pending', 'cancelled'));

create policy "customer reads own order items" on sales_order_items for select to authenticated
  using (exists (select 1 from sales_orders so where so.id = sales_order_id and so.customer_id = my_customer_id()));
create policy "customer adds items to own pending order" on sales_order_items for insert to authenticated
  with check (exists (select 1 from sales_orders so
                       where so.id = sales_order_id and so.customer_id = my_customer_id() and so.status = 'pending'));

-- invoices and payments
create policy "customer reads own invoices" on invoices for select to authenticated
  using (customer_id = my_customer_id());

create policy "customer reads own payments" on customer_payments for select to authenticated
  using (exists (select 1 from invoices i where i.id = invoice_id and i.customer_id = my_customer_id()));
create policy "customer reports payment" on customer_payments for insert to authenticated
  with check (confirmed = false
              and exists (select 1 from invoices i where i.id = invoice_id and i.customer_id = my_customer_id()));
