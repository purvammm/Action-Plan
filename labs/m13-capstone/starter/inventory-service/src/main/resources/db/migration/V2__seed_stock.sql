-- The canonical catalogue at the four dark stores. Every row holds 10,000 units so that repeated
-- load tests do not sell out; the meal kit at HSR Layout is nearly gone, for the out-of-stock saga.
insert into stock (store_code, sku, on_hand)
select s.store_code, p.sku, 10000
from (values ('PNQ-BANER'), ('PNQ-KOTHRUD'), ('BLR-HSR'), ('HYD-GACHI')) as s (store_code)
cross join (values ('RR-SKU-0042'), ('RR-SKU-0107'), ('RR-SKU-0230'), ('RR-SKU-0311'),
                   ('RR-SKU-0518'), ('RR-SKU-0725'), ('RR-SKU-0866')) as p (sku);

update stock set on_hand = 2 where store_code = 'BLR-HSR' and sku = 'RR-SKU-0725';
