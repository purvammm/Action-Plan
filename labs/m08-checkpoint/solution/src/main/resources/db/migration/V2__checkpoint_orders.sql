-- The checkpoint's data, generated here rather than stored: Ananya (Baner) has 20 orders, Rohan
-- (HSR Layout) 3 and Meera (Gachibowli) 2. The order with id n has (n % 3) + 1 lines. The customer IDs are
-- the Keycloak user IDs of the module 8 lab realm.
insert into orders (order_number, customer_id, store_code, status, total, placed_at)
select 'RR-PNQ-2027-' || lpad((100 + n)::text, 6, '0'), '8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042', 'PNQ-BANER',
       case when n < 18 then 'DELIVERED' else 'PLACED' end, 0, timestamptz '2027-10-01 13:30:00+00' + n * interval '1 day'
from generate_series(1, 20) as n;

insert into orders (order_number, customer_id, store_code, status, total, placed_at)
select 'RR-BLR-2027-' || lpad((450 + n)::text, 6, '0'), '5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456', 'BLR-HSR',
       'DELIVERED', 0, timestamptz '2027-10-05 14:05:00+00' + n * interval '2 days'
from generate_series(1, 3) as n;

insert into orders (order_number, customer_id, store_code, status, total, placed_at)
select 'RR-HYD-2027-' || lpad((780 + n)::text, 6, '0'), 'c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789', 'HYD-GACHI',
       'DELIVERED', 0, timestamptz '2027-10-07 14:20:00+00' + n * interval '3 days'
from generate_series(1, 2) as n;

-- Lines from the canonical catalogue; line k of order n is product (n + k) % 7.
insert into order_line (order_id, line_no, sku, name, quantity, unit_price)
select o.id, k, p.sku, p.name, 1 + (o.id + k) % 2, p.price
from orders o
cross join lateral generate_series(1, (o.id::int % 3) + 1) as k
join (values (0, 'RR-SKU-0042', 'Toned milk 500 ml', 30.00), (1, 'RR-SKU-0107', 'Paneer 200 g', 95.00),
             (2, 'RR-SKU-0230', 'Brown bread 400 g', 55.00), (3, 'RR-SKU-0311', 'Curd 400 g', 45.00),
             (4, 'RR-SKU-0518', 'Whole wheat atta 5 kg', 285.00), (5, 'RR-SKU-0725', 'Paneer tikka meal kit (serves 2)', 249.00),
             (6, 'RR-SKU-0866', 'Basmati rice 1 kg', 160.00)) as p (slot, sku, name, price)
  on p.slot = (o.id::int + k) % 7;

update orders o set total = (select sum(l.quantity * l.unit_price) from order_line l where l.order_id = o.id);
