-- Repeatable: re-applied whenever this file's checksum changes.
create or replace view available_stock as
select s.store_code, s.sku, p.name, s.on_hand - s.reserved as available
from stock s join product p using (sku);
