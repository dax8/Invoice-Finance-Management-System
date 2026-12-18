-- OPTIONAL demo data so the dashboards are not empty. Skip this file in production.

do $$
declare
  v_sam uuid := (select id from suppliers where name = 'Samsung');
  v_lg  uuid := (select id from suppliers where name = 'LG');
  v_tm  uuid := (select id from customers where name = 'Tehnomanija');
  v_gg  uuid := (select id from customers where name = 'Gigatron');
  v_po1 uuid; v_po2 uuid; v_so1 uuid; v_so2 uuid; v_so3 uuid; v_inv1 uuid; v_inv2 uuid;
begin
  -- PO 1: Samsung, received into stock, partly paid
  insert into purchase_orders (supplier_id, status, order_date, expected_date)
    values (v_sam, 'ordered', current_date - 60, current_date - 20) returning id into v_po1;
  insert into purchase_order_items (purchase_order_id, product_id, quantity, unit_price)
    select v_po1, id, 60, purchase_price from products where sku in ('SAM-QE55Q60', 'SAM-RB38');
  insert into shipments (purchase_order_id, status, carrier, container_no, port_of_origin, etd, eta, freight_cost, customs_cost, customs_cleared_at, delivered_at)
    values (v_po1, 'delivered', 'Maersk', 'MSKU1234567', 'Busan', current_date - 50, current_date - 22, 2400, 6100, current_date - 21, current_date - 19);
  update purchase_orders set status = 'received' where id = v_po1;
  insert into supplier_payments (purchase_order_id, amount, paid_at, reference)
    values (v_po1, 30000, current_date - 40, 'Advance 50%');

  -- PO 2: LG, currently in transit, unpaid
  insert into purchase_orders (supplier_id, status, order_date, expected_date)
    values (v_lg, 'ordered', current_date - 14, current_date + 18) returning id into v_po2;
  insert into purchase_order_items (purchase_order_id, product_id, quantity, unit_price)
    select v_po2, id, 40, purchase_price from products where sku in ('LG-S12ET', 'LG-GBB72');
  update purchase_orders set status = 'shipped' where id = v_po2;
  insert into shipments (purchase_order_id, status, carrier, container_no, port_of_origin, etd, eta, freight_cost)
    values (v_po2, 'in_transit', 'MSC', 'MSCU7654321', 'Busan', current_date - 6, current_date + 18, 2600);

  -- Sales: one paid, one overdue, one still pending
  insert into sales_orders (customer_id, status, order_date) values (v_tm, 'pending', current_date - 45) returning id into v_so1;
  insert into sales_order_items (sales_order_id, product_id, quantity, unit_price)
    select v_so1, id, 10, sale_price from products where sku = 'SAM-QE55Q60';
  update sales_orders set status = 'delivered' where id = v_so1;
  insert into invoices (sales_order_id, customer_id, issue_date, due_date, total)
    select v_so1, v_tm, current_date - 44, current_date - 14, total from sales_orders where id = v_so1 returning id into v_inv1;
  insert into customer_payments (invoice_id, amount, paid_at, confirmed)
    select v_inv1, total, current_date - 20, true from invoices where id = v_inv1;

  insert into sales_orders (customer_id, status, order_date) values (v_gg, 'pending', current_date - 40) returning id into v_so2;
  insert into sales_order_items (sales_order_id, product_id, quantity, unit_price)
    select v_so2, id, 12, sale_price from products where sku = 'SAM-RB38';
  update sales_orders set status = 'delivered' where id = v_so2;
  insert into invoices (sales_order_id, customer_id, issue_date, due_date, total)
    select v_so2, v_gg, current_date - 39, current_date - 9, total from sales_orders where id = v_so2 returning id into v_inv2;

  insert into sales_orders (customer_id, status, order_date) values (v_tm, 'pending', current_date - 1) returning id into v_so3;
  insert into sales_order_items (sales_order_id, product_id, quantity, unit_price)
    select v_so3, id, 5, sale_price from products where sku = 'SAM-AR12WF';
end $$;
