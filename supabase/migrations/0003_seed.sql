-- Reference data. Prices below are PLACEHOLDERS - replace with your real price lists.

insert into suppliers (name, country, contact_name, email, payment_terms_days) values
  ('Sony',    'Japan',       'Sony export desk',    'export@sony.example.com',    45),
  ('Samsung', 'South Korea', 'Samsung export desk', 'export@samsung.example.com', 30),
  ('LG',      'South Korea', 'LG export desk',      'export@lg.example.com',      30);

insert into customers (name, tax_id, email, city, payment_terms_days, credit_limit) values
  ('Tehnomanija', null, 'nabavka@tehnomanija.example.com', 'Beograd',   30, 150000),
  ('Tehnomedija', null, 'nabavka@tehnomedija.example.com', 'Beograd',   30, 100000),
  ('Gigatron',    null, 'nabavka@gigatron.example.com',    'Novi Sad',  45, 200000);

insert into products (sku, name, category, supplier_id, purchase_price, sale_price)
select v.sku, v.name, v.cat::product_category, s.id, v.buy, v.sell
from (values
  ('SONY-KD55X75',  'Sony Bravia 55" 4K Google TV',        'television',      'Sony',    520, 610),
  ('SONY-KD65X80',  'Sony Bravia 65" 4K Google TV',        'television',      'Sony',    780, 899),
  ('SAM-QE55Q60',   'Samsung QLED 55" Q60',                'television',      'Samsung', 480, 565),
  ('SAM-AR12WF',    'Samsung WindFree 12000 BTU inverter', 'air_conditioner', 'Samsung', 390, 465),
  ('SAM-RB38',      'Samsung RB38 combi refrigerator',     'refrigerator',    'Samsung', 430, 510),
  ('LG-OLED55C4',   'LG OLED evo 55" C4',                  'television',      'LG',      990, 1150),
  ('LG-S12ET',      'LG Dual Inverter 12000 BTU',          'air_conditioner', 'LG',      360, 429),
  ('LG-GBB72',      'LG GBB72 combi refrigerator',         'refrigerator',    'LG',      470, 559)
) as v(sku, name, cat, supplier, buy, sell)
join suppliers s on s.name = v.supplier;
