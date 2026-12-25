\echo '== 1. Ananya (customer 1001) opens her order history: no index yet'
explain (analyze, buffers)
select order_no, total, placed_at from customer_order
where customer_id = 1001 order by placed_at desc limit 20;

\echo '== 2. Composite index on (customer_id, placed_at desc): filter and order from one index'
create index customer_order_customer_idx on customer_order (customer_id, placed_at desc);
explain (analyze, buffers)
select order_no, total, placed_at from customer_order
where customer_id = 1001 order by placed_at desc limit 20;

\echo '== 3. Partial index: only the open orders the Baner packers need'
create index customer_order_open_idx on customer_order (store_code, placed_at) where status = 'PLACED';
explain (analyze, buffers, costs off)
select order_no, placed_at from customer_order
where store_code = 'PNQ-BANER' and status = 'PLACED' order by placed_at limit 10;
select indexrelid::regclass as index, pg_size_pretty(pg_relation_size(indexrelid)) as size
from pg_index where indrelid = 'customer_order'::regclass order by pg_relation_size(indexrelid);

\echo '== 4. Covering index (INCLUDE total): one day of HSR Layout sales without touching the table'
create index customer_order_store_idx on customer_order (store_code, placed_at, id) include (total);
explain (analyze, buffers, costs off)
select sum(total) from customer_order
where store_code = 'BLR-HSR'
  and placed_at >= '2027-10-25 00:00+05:30' and placed_at < '2027-10-26 00:00+05:30';
