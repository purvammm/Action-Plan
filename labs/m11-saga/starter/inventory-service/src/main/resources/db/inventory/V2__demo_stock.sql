-- Stock at the four dark stores. Paneer tikka meal kits are scarce at Gachibowli: 20 kits.
insert into stock (store, sku, on_hand)
select s.store, k.sku, case when s.store = 'HYD-GACHI' and k.sku = 'RR-SKU-0725' then 20 else 5000 end
from (values ('PNQ-BANER'), ('PNQ-KOTHRUD'), ('BLR-HSR'), ('HYD-GACHI')) as s(store)
cross join (values ('RR-SKU-0042'), ('RR-SKU-0107'), ('RR-SKU-0230'), ('RR-SKU-0311'), ('RR-SKU-0725')) as k(sku);
