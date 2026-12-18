-- DEVELOPMENT DEMO DATA. Run in the Supabase SQL editor (as postgres), after 0001-0003 and 0005.
--
-- WARNING: this first DELETES all purchase orders, shipments, supplier payments, sales orders,
-- invoices and customer payments and resets stock, so it can be re-run any time to get a fresh,
-- consistent demo. It never touches users, suppliers, customers or existing products.
-- Dates are relative to today, so the data always looks current.

begin;

-- ---------- reset transactional data ----------
delete from customer_payments;
delete from invoices;
delete from sales_orders;       -- items cascade
delete from supplier_payments;
delete from purchase_orders;    -- items and shipments cascade
update products set stock_qty = 0;
alter sequence po_seq restart with 1;
alter sequence so_seq restart with 1;
alter sequence inv_seq restart with 1;

-- ---------- a few more products (prices are placeholders) ----------
insert into products (sku, name, category, supplier_id, purchase_price, sale_price)
select v.sku, v.name, v.cat::product_category, s.id, v.buy, v.sell
from (values
  ('SONY-KD50X75', 'Sony Bravia 50" 4K Google TV',         'television',      'Sony',     390,  459),
  ('SONY-KD75X80', 'Sony Bravia 75" 4K Google TV',         'television',      'Sony',    1150, 1329),
  ('SAM-QE65Q70',  'Samsung QLED 65" Q70',                 'television',      'Samsung',  680,  799),
  ('SAM-AR18WF',   'Samsung WindFree 18000 BTU inverter',  'air_conditioner', 'Samsung',  520,  619),
  ('SAM-RT38',     'Samsung RT38 top-mount refrigerator',  'refrigerator',    'Samsung',  410,  489),
  ('SAM-RS68',     'Samsung RS68 side-by-side refrigerator','refrigerator',   'Samsung',  890, 1049),
  ('LG-OLED65C4',  'LG OLED evo 65" C4',                   'television',      'LG',      1450, 1679),
  ('LG-55UR78',    'LG UHD 55" UR78',                      'television',      'LG',       360,  429),
  ('LG-S18ET',     'LG Dual Inverter 18000 BTU',           'air_conditioner', 'LG',       480,  569),
  ('LG-GSBV70',    'LG GSBV70 side-by-side refrigerator',  'refrigerator',    'LG',       780,  929)
) as v(sku, name, cat, supplier, buy, sell)
join suppliers s on s.name = v.supplier
on conflict (sku) do nothing;

-- ---------- helpers (temporary: they vanish with the session) ----------
create function pg_temp.add_po(p_supplier text, p_day int, p_expected int, p_status po_status, p_lines jsonb)
returns uuid language plpgsql as $$
declare v_id uuid; l jsonb;
begin
  insert into purchase_orders (supplier_id, status, order_date, expected_date, created_at)
  select s.id, 'ordered', current_date + p_day, current_date + p_expected, (current_date + p_day) + time '09:30'
    from suppliers s where s.name = p_supplier
  returning id into v_id;
  if v_id is null then raise exception 'unknown supplier %', p_supplier; end if;
  for l in select value from jsonb_array_elements(p_lines) loop
    insert into purchase_order_items (purchase_order_id, product_id, quantity, unit_price)
    select v_id, p.id, (l ->> 'q')::int, p.purchase_price from products p where p.sku = l ->> 'sku';
    if not found then raise exception 'unknown sku %', l ->> 'sku'; end if;
  end loop;
  update purchase_orders set status = p_status where id = v_id;
  return v_id;
end $$;

create function pg_temp.add_ship(p_po uuid, p_status shipment_status, p_carrier text, p_container text, p_origin text,
                                 p_etd int, p_eta int, p_freight numeric, p_customs numeric, p_cleared int, p_delivered int)
returns void language sql as $$
  insert into shipments (purchase_order_id, status, carrier, container_no, port_of_origin, etd, eta,
                         freight_cost, customs_cost, customs_cleared_at, delivered_at)
  values (p_po, p_status, p_carrier, p_container, p_origin, current_date + p_etd, current_date + p_eta,
          p_freight, p_customs, current_date + p_cleared, current_date + p_delivered)
$$;

create function pg_temp.add_po_payment(p_po uuid, p_pct numeric, p_day int, p_ref text)
returns void language sql as $$
  insert into supplier_payments (purchase_order_id, amount, paid_at, reference)
  select id, round(total * p_pct / 100, 2), current_date + p_day, p_ref from purchase_orders where id = p_po
$$;

create function pg_temp.add_so(p_customer text, p_day int, p_status so_status, p_lines jsonb)
returns uuid language plpgsql as $$
declare v_id uuid; l jsonb;
begin
  insert into sales_orders (customer_id, status, order_date, created_at)
  select c.id, 'pending', current_date + p_day, (current_date + p_day) + time '11:00'
    from customers c where c.name = p_customer
  returning id into v_id;
  if v_id is null then raise exception 'unknown customer %', p_customer; end if;
  for l in select value from jsonb_array_elements(p_lines) loop
    insert into sales_order_items (sales_order_id, product_id, quantity, unit_price)
    select v_id, p.id, (l ->> 'q')::int, p.sale_price from products p where p.sku = l ->> 'sku';
    if not found then raise exception 'unknown sku %', l ->> 'sku'; end if;
  end loop;
  update sales_orders set status = p_status where id = v_id;
  return v_id;
end $$;

create function pg_temp.add_invoice(p_so uuid, p_day int)
returns uuid language sql as $$
  insert into invoices (sales_order_id, customer_id, issue_date, due_date, total, created_at)
  select so.id, so.customer_id, current_date + p_day, current_date + p_day + c.payment_terms_days, so.total,
         (current_date + p_day) + time '14:00'
    from sales_orders so join customers c on c.id = so.customer_id
   where so.id = p_so
  returning id
$$;

create function pg_temp.add_cust_payment(p_inv uuid, p_pct numeric, p_day int, p_confirmed boolean, p_method payment_method, p_ref text)
returns void language sql as $$
  insert into customer_payments (invoice_id, amount, paid_at, method, reference, confirmed)
  select id, round(total * p_pct / 100, 2), current_date + p_day, p_method, p_ref, p_confirmed from invoices where id = p_inv
$$;

-- ---------- scenario ----------
do $$
declare po uuid; so uuid; inv uuid;
begin
  -- ===== Purchase orders: goods already received =====
  po := pg_temp.add_po('Samsung', -120, -75, 'received',
    '[{"sku":"SAM-QE55Q60","q":80},{"sku":"SAM-QE65Q70","q":40},{"sku":"SAM-RB38","q":60},{"sku":"SAM-AR12WF","q":100}]');
  perform pg_temp.add_ship(po, 'delivered', 'Maersk', 'MSKU4417201', 'Busan', -112, -78, 4200, 11800, -76, -74);
  perform pg_temp.add_po_payment(po, 50, -110, 'Avans 50%');
  perform pg_temp.add_po_payment(po, 50, -72, 'Preostali iznos nakon isporuke');

  po := pg_temp.add_po('LG', -95, -55, 'received',
    '[{"sku":"LG-OLED55C4","q":20},{"sku":"LG-55UR78","q":60},{"sku":"LG-S12ET","q":80},{"sku":"LG-GBB72","q":50}]');
  perform pg_temp.add_ship(po, 'delivered', 'MSC', 'MSCU8820145', 'Busan', -88, -58, 3900, 9700, -57, -54);
  perform pg_temp.add_po_payment(po, 40, -90, 'Avans 40%');
  perform pg_temp.add_po_payment(po, 60, -50, 'Preostali iznos');

  po := pg_temp.add_po('Sony', -80, -40, 'received',
    '[{"sku":"SONY-KD55X75","q":50},{"sku":"SONY-KD65X80","q":30},{"sku":"SONY-KD50X75","q":40}]');
  perform pg_temp.add_ship(po, 'delivered', 'Hapag-Lloyd', 'HLXU3309876', 'Yokohama', -74, -45, 5100, 8400, -43, -41);
  perform pg_temp.add_po_payment(po, 70, -75, 'Avans 70%');          -- 30% still owed

  po := pg_temp.add_po('Samsung', -45, -12, 'received',
    '[{"sku":"SAM-AR18WF","q":60},{"sku":"SAM-RS68","q":25},{"sku":"SAM-RT38","q":40}]');
  perform pg_temp.add_ship(po, 'delivered', 'Maersk', 'MSKU5521090', 'Busan', -38, -14, 3600, 7900, -12, -10);
  perform pg_temp.add_po_payment(po, 30, -40, 'Avans 30%');
  perform pg_temp.add_po_payment(po, 20, -15, 'Dodatna uplata po isporuci');   -- 50% still owed

  -- ===== Purchase orders: still in the import pipeline =====
  po := pg_temp.add_po('LG', -30, -3, 'in_customs',
    '[{"sku":"LG-S18ET","q":50},{"sku":"LG-GSBV70","q":30},{"sku":"LG-OLED65C4","q":15}]');
  perform pg_temp.add_ship(po, 'at_customs', 'MSC', 'MSCU9917733', 'Busan', -24, -3, 3300, 0, null, null);
  perform pg_temp.add_po_payment(po, 40, -28, 'Avans 40%');

  po := pg_temp.add_po('Sony', -18, 9, 'shipped',
    '[{"sku":"SONY-KD75X80","q":20},{"sku":"SONY-KD65X80","q":25}]');
  perform pg_temp.add_ship(po, 'in_transit', 'MSC', 'MSCU6104418', 'Yokohama', -12, 9, 4700, 0, null, null);
  perform pg_temp.add_po_payment(po, 30, -16, 'Avans 30%');

  po := pg_temp.add_po('Samsung', -10, 28, 'confirmed',
    '[{"sku":"SAM-QE65Q70","q":30},{"sku":"SAM-AR12WF","q":40}]');
  perform pg_temp.add_ship(po, 'preparing', 'CMA CGM', null, 'Busan', 5, 35, 0, 0, null, null);

  po := pg_temp.add_po('LG', -4, 40, 'ordered',
    '[{"sku":"LG-55UR78","q":50},{"sku":"LG-OLED55C4","q":10}]');

  po := pg_temp.add_po('Sony', -2, 45, 'draft',
    '[{"sku":"SONY-KD50X75","q":30}]');

  po := pg_temp.add_po('Samsung', -100, -60, 'cancelled',
    '[{"sku":"SAM-RT38","q":10}]');

  -- ===== Sales orders and invoices =====
  -- older, fully paid invoices so the monthly charts cover about six months
  so := pg_temp.add_so('Tehnomedija', -150, 'delivered', '[{"sku":"SONY-KD55X75","q":6},{"sku":"SAM-QE55Q60","q":4}]');
  inv := pg_temp.add_invoice(so, -148);
  perform pg_temp.add_cust_payment(inv, 100, -120, true, 'bank_transfer', 'Uplata po fakturi');

  so := pg_temp.add_so('Gigatron', -135, 'delivered', '[{"sku":"SAM-AR12WF","q":10},{"sku":"SAM-RB38","q":6}]');
  inv := pg_temp.add_invoice(so, -133);
  perform pg_temp.add_cust_payment(inv, 100, -95, true, 'bank_transfer', 'Uplata po fakturi');

  so := pg_temp.add_so('Tehnomanija', -110, 'delivered', '[{"sku":"LG-GBB72","q":5},{"sku":"LG-55UR78","q":8}]');
  inv := pg_temp.add_invoice(so, -108);
  perform pg_temp.add_cust_payment(inv, 100, -70, true, 'bank_transfer', 'Uplata po fakturi');

  -- paid in full
  so := pg_temp.add_so('Tehnomanija', -70, 'delivered', '[{"sku":"SAM-QE55Q60","q":20},{"sku":"SAM-RB38","q":15}]');
  inv := pg_temp.add_invoice(so, -68);
  perform pg_temp.add_cust_payment(inv, 100, -45, true, 'bank_transfer', 'Uplata po fakturi');

  -- overdue, partly paid
  so := pg_temp.add_so('Gigatron', -65, 'delivered', '[{"sku":"SAM-QE55Q60","q":25},{"sku":"SAM-AR12WF","q":30},{"sku":"SAM-QE65Q70","q":10}]');
  inv := pg_temp.add_invoice(so, -63);
  perform pg_temp.add_cust_payment(inv, 60, -30, true, 'bank_transfer', 'Delimična uplata');

  -- paid in full
  so := pg_temp.add_so('Tehnomedija', -55, 'delivered', '[{"sku":"LG-OLED55C4","q":8},{"sku":"LG-55UR78","q":20},{"sku":"LG-S12ET","q":25}]');
  inv := pg_temp.add_invoice(so, -53);
  perform pg_temp.add_cust_payment(inv, 100, -20, true, 'bank_transfer', 'Uplata po fakturi');

  -- overdue, nothing paid
  so := pg_temp.add_so('Tehnomanija', -50, 'delivered', '[{"sku":"SONY-KD55X75","q":15},{"sku":"SONY-KD65X80","q":10}]');
  inv := pg_temp.add_invoice(so, -48);

  -- partly paid, not yet due
  so := pg_temp.add_so('Gigatron', -40, 'delivered', '[{"sku":"LG-GBB72","q":15},{"sku":"SAM-RB38","q":20},{"sku":"LG-S12ET","q":20}]');
  inv := pg_temp.add_invoice(so, -38);
  perform pg_temp.add_cust_payment(inv, 50, -10, true, 'bank_transfer', 'Avans');

  -- overdue, nothing paid
  so := pg_temp.add_so('Tehnomedija', -35, 'delivered', '[{"sku":"SONY-KD50X75","q":12},{"sku":"SAM-QE55Q60","q":15}]');
  inv := pg_temp.add_invoice(so, -33);

  -- unpaid, not yet due, customer has reported a payment that waits for confirmation
  so := pg_temp.add_so('Tehnomanija', -25, 'delivered', '[{"sku":"SAM-AR12WF","q":25},{"sku":"SAM-RS68","q":8}]');
  inv := pg_temp.add_invoice(so, -23);
  perform pg_temp.add_cust_payment(inv, 100, -1, false, 'bank_transfer', 'Uplaćeno juče');

  -- shipped, invoiced, unpaid
  so := pg_temp.add_so('Gigatron', -15, 'shipped', '[{"sku":"SAM-AR18WF","q":20},{"sku":"SAM-RT38","q":12},{"sku":"LG-OLED55C4","q":6}]');
  inv := pg_temp.add_invoice(so, -12);

  -- delivered and paid recently
  so := pg_temp.add_so('Tehnomedija', -10, 'delivered', '[{"sku":"LG-55UR78","q":20},{"sku":"LG-GBB72","q":10}]');
  inv := pg_temp.add_invoice(so, -8);
  perform pg_temp.add_cust_payment(inv, 100, -2, true, 'card', 'Kartica');

  -- not shipped yet (admin can issue the invoice from the order page)
  so := pg_temp.add_so('Tehnomanija', -6, 'confirmed', '[{"sku":"SAM-QE65Q70","q":15},{"sku":"SONY-KD55X75","q":10}]');

  -- waiting for admin confirmation
  so := pg_temp.add_so('Gigatron', -3, 'pending', '[{"sku":"SAM-AR12WF","q":30},{"sku":"SAM-RS68","q":10}]');
  so := pg_temp.add_so('Tehnomedija', -2, 'pending', '[{"sku":"SONY-KD65X80","q":8},{"sku":"SAM-QE55Q60","q":12}]');

  -- paid in full in two instalments
  so := pg_temp.add_so('Gigatron', -85, 'delivered', '[{"sku":"SAM-RT38","q":10},{"sku":"LG-GBB72","q":10}]');
  inv := pg_temp.add_invoice(so, -83);
  perform pg_temp.add_cust_payment(inv, 40, -60, true, 'bank_transfer', 'Prva rata');
  perform pg_temp.add_cust_payment(inv, 60, -35, true, 'bank_transfer', 'Druga rata');

  -- overdue, partly paid in cash
  so := pg_temp.add_so('Tehnomanija', -60, 'delivered', '[{"sku":"SONY-KD50X75","q":8},{"sku":"LG-S12ET","q":10}]');
  inv := pg_temp.add_invoice(so, -58);
  perform pg_temp.add_cust_payment(inv, 30, -40, true, 'cash', 'Gotovinska uplata');

  -- paid by card
  so := pg_temp.add_so('Tehnomedija', -20, 'delivered', '[{"sku":"SAM-RS68","q":5},{"sku":"SAM-AR18WF","q":10}]');
  inv := pg_temp.add_invoice(so, -18);
  perform pg_temp.add_cust_payment(inv, 100, -5, true, 'card', 'Kartica');

  -- unpaid, half of it reported by the customer and waiting for confirmation
  so := pg_temp.add_so('Tehnomanija', -12, 'delivered', '[{"sku":"SAM-QE55Q60","q":10}]');
  inv := pg_temp.add_invoice(so, -10);
  perform pg_temp.add_cust_payment(inv, 50, -2, false, 'bank_transfer', 'Uplaćeno, čeka potvrdu');

  -- cancelled
  so := pg_temp.add_so('Tehnomanija', -90, 'cancelled', '[{"sku":"SAM-RB38","q":5}]');
end $$;

commit;

-- ---------- quick check: what the demo now contains ----------
select 'purchase_orders' as what, status::text as status, count(*) from purchase_orders group by status
union all select 'sales_orders', status::text, count(*) from sales_orders group by status
union all select 'invoices', status, count(*) from invoice_overview group by status
union all select 'stock_units_total', 'all', coalesce(sum(stock_qty), 0) from products
order by 1, 2;
