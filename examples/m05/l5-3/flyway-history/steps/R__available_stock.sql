-- Repeatable: re-applied whenever this file's checksum changes.
create or replace view available_stock as
select store_code, sku, on_hand - reserved as available
from stock;
