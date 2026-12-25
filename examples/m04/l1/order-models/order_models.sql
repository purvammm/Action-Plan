-- order_models.sql: the same Diwali-sale orders modelled two ways in PostgreSQL 19: normalised tables and
-- one JSONB document per order. It measures the reads each model makes cheap and the writes it makes costly.
-- Run: psql -X -q -f order_models.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; about 10 seconds)
\set ON_ERROR_STOP on
\pset footer off
-- A fixed seed gives the same data on every run.
SELECT setseed(0.42) AS seeded \gset

-- 1. Normalised: every fact is stored once. An order line copies the price at the time of sale on purpose:
--    that is a fact about the order (a snapshot), not a duplicate of the catalogue price.
CREATE TABLE products (
  sku         text   PRIMARY KEY,
  name        text   NOT NULL,
  price_paise bigint NOT NULL CHECK (price_paise > 0)
);
CREATE TABLE orders (
  order_id   text        PRIMARY KEY,
  user_id    text        NOT NULL,
  created_at timestamptz NOT NULL,
  status     text        NOT NULL
);
CREATE TABLE order_items (
  order_id    text   NOT NULL REFERENCES orders,
  line        int    NOT NULL,
  sku         text   NOT NULL REFERENCES products,
  qty         int    NOT NULL CHECK (qty > 0),
  price_paise bigint NOT NULL,
  PRIMARY KEY (order_id, line)
);
CREATE INDEX orders_by_user ON orders (user_id, created_at DESC);

INSERT INTO products VALUES ('DIYA-12', 'Brass diya set, 12 pieces', 124950);
INSERT INTO products SELECT 'SKU-' || lpad(g::text, 4, '0'), 'Festive item ' || g, 1000 + (random() * 500000)::bigint
FROM generate_series(1, 1999) AS g;
-- 200,000 orders from 20,000 users in the sale's first evening, one to five lines each. The arithmetic
-- spreads users, line counts and products evenly; the diya set is on about 3% of lines, never twice in one order.
INSERT INTO orders
SELECT 'SGM-ORD-2027-' || lpad(g::text, 6, '0'), 'u_' || (1 + (g * 7919) % 20000),
       timestamptz '2027-10-28 18:00+05:30' + g * interval '100 ms', 'placed'
FROM generate_series(1, 200000) AS g;
INSERT INTO order_items
SELECT x.order_id, x.line, p.sku, x.qty, p.price_paise
FROM (SELECT 'SGM-ORD-2027-' || lpad(g::text, 6, '0') AS order_id, l AS line,
             CASE WHEN (g * 31 + l * 17) % 50 = 0 THEN 'DIYA-12'
                  ELSE 'SKU-' || lpad((1 + (g * 31 + l * 17) % 1999)::text, 4, '0') END AS sku,
             1 + (g + l) % 3 AS qty
      FROM generate_series(1, 200000) AS g CROSS JOIN generate_series(1, 5) AS l
      WHERE l <= 1 + (g * 7) % 5) AS x
JOIN products p USING (sku);

-- 2. Document: one row per order with its lines embedded, each carrying a copy of the product's name.
CREATE TABLE order_docs (
  order_id   text        PRIMARY KEY,
  user_id    text        NOT NULL,
  created_at timestamptz NOT NULL,
  doc        jsonb       NOT NULL
);
INSERT INTO order_docs
SELECT o.order_id, o.user_id, o.created_at,
       jsonb_build_object('status', o.status, 'items',
         jsonb_agg(jsonb_build_object('sku', i.sku, 'name', p.name, 'qty', i.qty, 'price_paise', i.price_paise) ORDER BY i.line))
FROM orders o JOIN order_items i USING (order_id) JOIN products p USING (sku)
GROUP BY o.order_id;
CREATE INDEX order_docs_by_user ON order_docs (user_id, created_at DESC);
CREATE INDEX order_docs_contents ON order_docs USING gin (doc jsonb_path_ops);
VACUUM ANALYZE;
CHECKPOINT;

-- Run each query once without output first, so the plans below show warm caches ("hit") only.
\o /dev/null
SELECT * FROM orders o JOIN order_items i USING (order_id) JOIN products p USING (sku) WHERE o.order_id = 'SGM-ORD-2027-000042';
SELECT doc FROM order_docs WHERE order_id = 'SGM-ORD-2027-000042';
SELECT count(*) FROM order_docs WHERE doc @> '{"items": [{"sku": "DIYA-12"}]}';
\o

\echo '== Rows and storage =='
SELECT (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM order_items) AS order_lines,
       pg_size_pretty(pg_total_relation_size('orders') + pg_total_relation_size('order_items')
                      + pg_total_relation_size('products')) AS normalised_with_indexes,
       pg_size_pretty(pg_total_relation_size('order_docs')) AS documents_with_indexes;

\echo
\echo '== AP1, open one order. Normalised: three tables joined =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT o.status, i.line, p.name, i.qty, i.price_paise
FROM orders o JOIN order_items i USING (order_id) JOIN products p USING (sku)
WHERE o.order_id = 'SGM-ORD-2027-000042';

\echo '== AP1 as a document: one index lookup, one row =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT doc FROM order_docs WHERE order_id = 'SGM-ORD-2027-000042';

\echo '== AP4, every order that contains the diya set (GIN index on the documents) =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT count(*) FROM order_docs WHERE doc @> '{"items": [{"sku": "DIYA-12"}]}';

\echo
\echo '== The price of embedding: the product is renamed =='
WITH renamed AS (
  UPDATE products SET name = 'Brass diya set (12)' WHERE sku = 'DIYA-12' RETURNING 1
)
SELECT 'normalised: products' AS model, count(*) AS rows_rewritten FROM renamed;

-- Every order document that embeds a copy of the name must be rewritten, or it keeps the old name.
WITH renamed AS (
  UPDATE order_docs d
  SET doc = jsonb_set(d.doc, '{items}',
            (SELECT jsonb_agg(CASE WHEN e->>'sku' = 'DIYA-12' THEN jsonb_set(e, '{name}', '"Brass diya set (12)"') ELSE e END)
             FROM jsonb_array_elements(d.doc->'items') AS e))
  WHERE d.doc @> '{"items": [{"sku": "DIYA-12"}]}'
  RETURNING 1
)
SELECT 'documents: order_docs' AS model, count(*) AS rows_rewritten FROM renamed;
