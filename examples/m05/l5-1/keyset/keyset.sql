create index customer_order_store_idx on customer_order (store_code, placed_at, id) include (total);

\echo '== 1. Page 2,001 of the Baner order list with OFFSET'
explain (analyze, buffers, costs off)
select id, order_no, placed_at from customer_order
where store_code = 'PNQ-BANER'
order by placed_at desc, id desc
offset 40000 limit 20;

-- The client keeps the last row of the page it shows: that is the bookmark.
select placed_at as last_placed_at, id as last_id
from (select id, placed_at from customer_order where store_code = 'PNQ-BANER'
      order by placed_at desc, id desc offset 39999 limit 1) p \gset

\echo '== 2. The same page by keyset: seek past the bookmark, read 20 rows'
explain (analyze, buffers, costs off)
select id, order_no, placed_at from customer_order
where store_code = 'PNQ-BANER' and (placed_at, id) < (:'last_placed_at', :last_id)
order by placed_at desc, id desc
limit 20;

\echo '== 3. Both queries return the same 20 orders'
select count(*) as same_rows from (
    (select id from customer_order where store_code = 'PNQ-BANER'
     order by placed_at desc, id desc offset 40000 limit 20)
    intersect
    (select id from customer_order
     where store_code = 'PNQ-BANER' and (placed_at, id) < (:'last_placed_at', :last_id)
     order by placed_at desc, id desc limit 20)) both_pages;
