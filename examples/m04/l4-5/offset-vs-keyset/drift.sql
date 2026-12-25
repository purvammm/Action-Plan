\pset footer off
\echo '-- Page 1 of the Gachibowli list (3 rows per page)'
SELECT order_no FROM orders WHERE store_code = 'HYD-GACHI'
ORDER BY placed_at DESC, id DESC LIMIT 3;
SELECT placed_at AS p1_placed_at, id AS p1_id FROM orders WHERE store_code = 'HYD-GACHI'
ORDER BY placed_at DESC, id DESC OFFSET 2 LIMIT 1 \gset

\echo '-- Meera places a new order before the client asks for page 2'
INSERT INTO orders
SELECT 1000000, 'RR-HYD-2028-000001', 'HYD-GACHI', max(placed_at) + interval '1 second', 4500 FROM orders;

\echo '-- Page 2 with OFFSET 3: the last row of page 1 is shown again'
SELECT order_no FROM orders WHERE store_code = 'HYD-GACHI'
ORDER BY placed_at DESC, id DESC OFFSET 3 LIMIT 3;

\echo '-- Page 2 with a keyset after the last row of page 1: no repeat'
SELECT order_no FROM orders WHERE store_code = 'HYD-GACHI'
  AND (placed_at, id) < (:'p1_placed_at', :p1_id)
ORDER BY placed_at DESC, id DESC LIMIT 3;
