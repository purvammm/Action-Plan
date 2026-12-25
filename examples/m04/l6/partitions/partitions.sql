-- partitions.sql: hash partitioning, pruning and local versus global indexes on PostgreSQL 19.
-- Run: psql -X -q -f partitions.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; the course default is localhost:5432)
-- PostgreSQL partitions one table inside one server. A sharded store does the same across servers,
-- and its router has the same choices to make: one partition, or ask them all.
\pset footer off

-- The Diwali sale's first hour: 200,000 orders, partitioned by merchant so a merchant's dashboard
-- reads one partition. m_blasters_store (the Bengaluru Blasters fan store) has a flash deal and
-- takes 3 of every 10 orders; 1,999 other merchants share the rest.
CREATE TABLE orders (
  merchant_id  text        NOT NULL,
  order_id     text        NOT NULL,
  created_at   timestamptz NOT NULL,
  amount_paise bigint      NOT NULL,
  PRIMARY KEY (merchant_id, created_at, order_id)
) PARTITION BY HASH (merchant_id);

SELECT format('CREATE TABLE orders_p%s PARTITION OF orders FOR VALUES WITH (MODULUS 8, REMAINDER %s)', r, r)
FROM generate_series(0, 7) AS r \gexec

INSERT INTO orders
SELECT CASE WHEN g % 10 < 3 THEN 'm_blasters_store' ELSE 'm_' || (g * 7919 % 1999) END,
       'SGM-ORD-2027-' || lpad(g::text, 6, '0'),
       timestamptz '2027-10-28 00:00+05:30' + g * interval '18 ms',
       49900 + g % 7 * 10000
FROM generate_series(1, 200000) AS g;
ANALYZE orders;

\echo
\echo '== Rows per partition: hashing spreads 1,999 merchants evenly, but not one big one =='
SELECT tableoid::regclass AS partition, count(*) AS orders,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS share_pct,
       bool_or(merchant_id = 'm_blasters_store') AS has_blasters
FROM orders GROUP BY 1 ORDER BY 1;

\echo
\echo '== A merchant''s last 10 minutes: the planner prunes to one partition =='
EXPLAIN (COSTS OFF)
SELECT order_id, amount_paise FROM orders
WHERE merchant_id = 'm_7' AND created_at >= timestamptz '2027-10-28 00:50+05:30';

\echo
\echo '== Kavya''s receipt by order_id alone: a local index on every partition, and all 8 are asked =='
CREATE INDEX orders_order_id ON orders (order_id);
EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE order_id = 'SGM-ORD-2027-000042';

\echo
\echo '== A unique index on order_id alone would have to be global: PostgreSQL refuses =='
\set ON_ERROR_STOP 0
CREATE UNIQUE INDEX orders_order_id_unique ON orders (order_id);
\set ON_ERROR_STOP 1

\echo
\echo '== A global index by hand: order_id -> merchant_id, partitioned by order_id =='
CREATE TABLE order_lookup (
  order_id    text PRIMARY KEY,
  merchant_id text NOT NULL
) PARTITION BY HASH (order_id);
SELECT format('CREATE TABLE order_lookup_p%s PARTITION OF order_lookup FOR VALUES WITH (MODULUS 8, REMAINDER %s)', r, r)
FROM generate_series(0, 7) AS r \gexec
INSERT INTO order_lookup SELECT order_id, merchant_id FROM orders;
ANALYZE order_lookup;

-- Step 1 reads one partition of the lookup table ...
EXPLAIN (COSTS OFF)
SELECT merchant_id FROM order_lookup WHERE order_id = 'SGM-ORD-2027-000042';
SELECT merchant_id FROM order_lookup WHERE order_id = 'SGM-ORD-2027-000042' \gset
-- ... and step 2 reads one partition of orders.
EXPLAIN (COSTS OFF)
SELECT * FROM orders WHERE merchant_id = :'merchant_id' AND order_id = 'SGM-ORD-2027-000042';
SELECT merchant_id, order_id, amount_paise FROM orders
WHERE merchant_id = :'merchant_id' AND order_id = 'SGM-ORD-2027-000042';
