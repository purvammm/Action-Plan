-- Demo data for the dev profile only (spring.flyway.locations adds db/demo): the stock at the
-- four dark stores at 19:59 on Diwali evening. Rows that already exist are left alone.
insert into stock (store_code, sku, on_hand, reserved) values
    ('PNQ-BANER',   'RR-SKU-0042', 50, 0),
    ('PNQ-KOTHRUD', 'RR-SKU-0042', 12, 0),
    ('BLR-HSR',     'RR-SKU-0042', 40, 0),
    ('HYD-GACHI',   'RR-SKU-0042',  8, 0)
on conflict (store_code, sku) do nothing;
