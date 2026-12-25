-- Diwali evening at Baner: 3 packs of toned milk left, 1 already reserved.
delete from stock where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0042';
insert into stock (store_code, sku, on_hand, reserved) values ('PNQ-BANER', 'RR-SKU-0042', 3, 1);
