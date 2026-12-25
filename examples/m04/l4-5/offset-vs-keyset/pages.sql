\pset footer off
\echo '-- Page 10,001 of the Baner order list (20 rows per page) with OFFSET'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT order_no, placed_at, total_paise FROM orders
WHERE store_code = 'PNQ-BANER'
ORDER BY placed_at DESC, id DESC
OFFSET 200000 LIMIT 20;

-- The cursor for that page: the sort key of the last row on the previous page.
SELECT placed_at AS last_placed_at, id AS last_id FROM orders
WHERE store_code = 'PNQ-BANER'
ORDER BY placed_at DESC, id DESC
OFFSET 199999 LIMIT 1 \gset

\echo '-- The same page with a keyset (seek) condition'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT order_no, placed_at, total_paise FROM orders
WHERE store_code = 'PNQ-BANER'
  AND (placed_at, id) < (:'last_placed_at', :last_id)
ORDER BY placed_at DESC, id DESC
LIMIT 20;

\echo '-- "Page 1 of 12,500" needs an exact count first'
SET max_parallel_workers_per_gather = 0;   -- one process, so the plan is the same everywhere
EXPLAIN (ANALYZE, COSTS OFF)
SELECT count(*) FROM orders WHERE store_code = 'PNQ-BANER';
