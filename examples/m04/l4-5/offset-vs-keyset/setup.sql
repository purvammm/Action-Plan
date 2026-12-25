-- About a million orders, 250,000 per dark store, one every 7 seconds per store.
CREATE TABLE orders (
  id          bigint PRIMARY KEY,
  order_no    text        NOT NULL,
  store_code  text        NOT NULL,
  placed_at   timestamptz NOT NULL,
  total_paise bigint      NOT NULL
);
INSERT INTO orders
SELECT i,
       'RR-' || (ARRAY['PNQ', 'PNQ', 'BLR', 'HYD'])[1 + i % 4] || '-2027-' || lpad(i::text, 6, '0'),
       (ARRAY['PNQ-BANER', 'PNQ-KOTHRUD', 'BLR-HSR', 'HYD-GACHI'])[1 + i % 4],
       timestamptz '2027-01-01 06:00:00+05:30' + (i / 4) * interval '7 seconds',
       3000 + (i * 37) % 90000
FROM generate_series(1, 999999) AS i;
-- The filter column first, then the sort key of the list with id as the tie-breaker.
CREATE INDEX orders_store_placed_id ON orders (store_code, placed_at DESC, id DESC);
VACUUM ANALYZE orders;
