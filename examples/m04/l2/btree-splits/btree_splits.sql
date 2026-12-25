-- btree_splits.sql: what page splits do to a B-tree in PostgreSQL 19. The same million order ids are
-- inserted in key order into one table and in random order into another. Lesson 4.2.
-- Run: psql -X -q -f btree_splits.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; about 15 seconds)
\pset footer off
CREATE EXTENSION IF NOT EXISTS pgstattuple;          -- pgstatindex(): levels, pages and fill of a B-tree
-- A fixed seed gives the same "random" order on every run.
SELECT setseed(0.42) AS seeded \gset

CREATE TABLE orders_seq (order_id bigint PRIMARY KEY, status smallint NOT NULL);
CREATE TABLE orders_rnd (order_id bigint PRIMARY KEY, status smallint NOT NULL);

-- Ids 10, 20, …, 10,000,000: the gaps leave room for later inserts between existing keys.
SELECT pg_current_wal_lsn() AS w0 \gset
INSERT INTO orders_seq SELECT g * 10, 1 FROM generate_series(1, 1000000) AS g;
SELECT pg_current_wal_lsn() AS w1 \gset
INSERT INTO orders_rnd SELECT g * 10, 1 FROM generate_series(1, 1000000) AS g ORDER BY random();
SELECT pg_current_wal_lsn() AS w2 \gset

\echo '== 1. The same million keys, two insertion orders =='
SELECT 'in key order' AS inserted, tree_level + 1 AS levels, leaf_pages, internal_pages,
       avg_leaf_density AS leaf_fill_pct, pg_size_pretty(index_size) AS index_size,
       pg_size_pretty(pg_wal_lsn_diff(:'w1', :'w0')) AS wal_for_load
FROM pgstatindex('orders_seq_pkey')
UNION ALL
SELECT 'random order', tree_level + 1, leaf_pages, internal_pages, avg_leaf_density,
       pg_size_pretty(index_size), pg_size_pretty(pg_wal_lsn_diff(:'w2', :'w1'))
FROM pgstatindex('orders_rnd_pkey');

\echo '== 2. A point lookup reads one page per level, plus the table page =='
VACUUM ANALYZE orders_rnd;
SELECT status FROM orders_rnd WHERE order_id = 4242420 \gset
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT status FROM orders_rnd WHERE order_id = 4242420;

\echo '== 3. After a checkpoint: 10,000 more orders at the right edge, then 10,000 between existing keys =='
CHECKPOINT;
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF, SUMMARY OFF)
INSERT INTO orders_seq SELECT (1000000 + g) * 10, 1 FROM generate_series(1, 10000) AS g;
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF, SUMMARY OFF)
INSERT INTO orders_rnd SELECT (floor(random() * 1000000) * 10 + 5)::bigint, 1 FROM generate_series(1, 10000) AS g
ON CONFLICT DO NOTHING;

\echo '== 4. Rebuilding the randomly filled index packs its pages again =='
REINDEX INDEX orders_rnd_pkey;
SELECT 'random order, after REINDEX' AS inserted, tree_level + 1 AS levels, leaf_pages,
       avg_leaf_density AS leaf_fill_pct, pg_size_pretty(index_size) AS index_size
FROM pgstatindex('orders_rnd_pkey');
