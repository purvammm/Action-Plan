-- Repeatable: re-applied whenever this file's checksum changes.
-- CREATE OR REPLACE VIEW may only add columns at the end.
create or replace view available_stock as
select s.store_code, s.sku, s.on_hand - s.reserved as available, p.name
from stock s join product p using (sku);
