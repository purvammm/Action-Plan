-- index_cost.sql: what every index costs on the write path in PostgreSQL 19. The same 200,000 orders go into
-- a table with only its primary key and into one with five more indexes. Lesson 4.3.
-- Run: psql -X -q -f index_cost.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; about 10 seconds)
\set ON_ERROR_STOP on
\pset footer off
-- Enough memory for the generated rows, so the plans show no temporary files.
SET work_mem = '64MB';
CREATE TABLE orders_lean (
  order_id    bigint      PRIMARY KEY,
  user_id     bigint      NOT NULL,
  merchant_id int         NOT NULL,
  status      text        NOT NULL,
  created_at  timestamptz NOT NULL,
  total_paise bigint      NOT NULL
);
CREATE TABLE orders_heavy (LIKE orders_lean INCLUDING ALL);              -- the same columns and primary key
CREATE INDEX ON orders_heavy (user_id, created_at DESC);                 -- "my orders"
CREATE INDEX ON orders_heavy (merchant_id, created_at DESC) INCLUDE (status, total_paise);   -- dashboards
CREATE INDEX ON orders_heavy (created_at);                               -- reports by time
CREATE INDEX ON orders_heavy (status);                                   -- the support team's filter
CREATE INDEX ON orders_heavy (total_paise);                              -- added "just in case"; nobody queries it

-- The batch: 200,000 new orders in order_id order. Re-seeding before each insert gives both tables the same rows.
CREATE VIEW batch AS
SELECT g AS order_id, 1 + (g * 7919) % 100000 AS user_id, (1 + (g * 31) % 500)::int AS merchant_id,
       'placed'::text AS status, timestamptz '2027-10-28 20:00+05:30' + g * interval '10 ms' AS created_at,
       1000 + (random() * 500000)::bigint AS total_paise
FROM generate_series(1::bigint, 200000) AS g;

\echo '== The same 200,000 inserts: primary key only, then primary key plus five indexes =='
CHECKPOINT;
SELECT setseed(0.42) AS seeded \gset
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF) INSERT INTO orders_lean SELECT * FROM batch;
CHECKPOINT;
SELECT setseed(0.42) AS seeded \gset
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF) INSERT INTO orders_heavy SELECT * FROM batch;
SELECT count(*) AS rows_that_differ FROM (SELECT * FROM orders_lean EXCEPT SELECT * FROM orders_heavy) AS d;

\echo '== What the indexes take on disk =='
SELECT relname AS table_name, pg_size_pretty(pg_table_size(relid)) AS table_size,
       pg_size_pretty(pg_indexes_size(relid)) AS indexes_size,
       (SELECT count(*) FROM pg_index i WHERE i.indrelid = t.relid) AS indexes
FROM pg_stat_user_tables t WHERE relname LIKE 'orders_%' ORDER BY relname DESC;
