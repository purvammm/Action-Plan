-- plans.sql: indexes and EXPLAIN (ANALYZE, BUFFERS) on PostgreSQL 19, using the Diwali sale's orders table.
-- Lesson 4.3. Run: psql -X -q -f plans.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; about 10 seconds)
\set ON_ERROR_STOP on
\pset footer off
-- One process per query keeps the plans short; parallel workers would add Gather nodes.
SET max_parallel_workers_per_gather = 0;
SELECT setseed(0.42) AS seeded \gset

CREATE TABLE orders (
  order_id    bigint      PRIMARY KEY,
  user_id     bigint      NOT NULL,
  merchant_id int         NOT NULL,
  status      text        NOT NULL,
  created_at  timestamptz NOT NULL,
  total_paise bigint      NOT NULL
);
-- One million orders over ten days, 100,000 users, 500 merchants. As in real life, the newest 1% are
-- still pending and the next 5% shipped; 2% of the older ones were cancelled; the rest were delivered.
INSERT INTO orders
SELECT g, 1 + (g * 7919) % 100000, 1 + (g * 31) % 500,
       CASE WHEN g > 990000 THEN 'pending' WHEN g > 940000 THEN 'shipped'
            WHEN g % 50 = 1 THEN 'cancelled' ELSE 'delivered' END,
       timestamptz '2027-10-20 00:00+05:30' + g * interval '864 ms',
       1000 + (random() * 500000)::bigint
FROM generate_series(1::bigint, 1000000) AS g;
VACUUM ANALYZE orders;

\echo '== 1. Merchant 42 opens the dashboard: its 10 newest orders, with no index to help =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT order_id, status, total_paise FROM orders WHERE merchant_id = 42 ORDER BY created_at DESC LIMIT 10;

\echo '== 2. A composite index: the equality column first, then the sort column =='
CREATE INDEX orders_merchant_recent ON orders (merchant_id, created_at DESC);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT order_id, status, total_paise FROM orders WHERE merchant_id = 42 ORDER BY created_at DESC LIMIT 10;

\echo '== 3. A covering index: INCLUDE the selected columns and the table is not visited =='
DROP INDEX orders_merchant_recent;
CREATE INDEX orders_merchant_recent ON orders (merchant_id, created_at DESC) INCLUDE (order_id, status, total_paise);
VACUUM orders;   -- marks pages all-visible, which index-only scans rely on
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT order_id, status, total_paise FROM orders WHERE merchant_id = 42 ORDER BY created_at DESC LIMIT 10;

\echo '== 4. Leftmost prefix: one hour of orders across all merchants, with only that index =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT count(*) FROM orders WHERE created_at >= '2027-10-28 20:00+05:30' AND created_at < '2027-10-28 21:00+05:30';

\echo '== 5. The same hour with an index that starts with created_at =='
CREATE INDEX orders_created ON orders (created_at);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT count(*) FROM orders WHERE created_at >= '2027-10-28 20:00+05:30' AND created_at < '2027-10-28 21:00+05:30';

\echo '== 6. Selectivity: one index on status, used for 1% of the rows but not for 92% =='
CREATE INDEX orders_status ON orders (status);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT sum(total_paise) FROM orders WHERE status = 'pending';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT sum(total_paise) FROM orders WHERE status = 'delivered';

\echo '== 7. A partial index holds only the rows one query needs: orders pending for over an hour at midnight =='
CREATE INDEX orders_pending ON orders (created_at) WHERE status = 'pending';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT order_id FROM orders WHERE status = 'pending' AND created_at < '2027-10-29 23:00+05:30';
SELECT indexrelname AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes WHERE relname = 'orders' ORDER BY pg_relation_size(indexrelid) DESC;
