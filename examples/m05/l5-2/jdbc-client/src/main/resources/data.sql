insert into stock (store_code, sku, on_hand, reserved) values
    ('PNQ-BANER', 'RR-SKU-0042', 20, 0),
    ('PNQ-KOTHRUD', 'RR-SKU-0042', 12, 0),
    ('BLR-HSR', 'RR-SKU-0042', 40, 0),
    ('HYD-GACHI', 'RR-SKU-0042', 8, 0)
on conflict do nothing;
