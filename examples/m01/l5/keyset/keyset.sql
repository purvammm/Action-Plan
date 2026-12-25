-- keyset.sql: offset versus keyset (cursor) pagination on PostgreSQL 19.
-- Run: psql -X -q -f keyset.sql   (uses PGHOST, PGPORT, PGUSER and PGDATABASE; the course default is localhost:5432)
\pset footer off

-- SangamLink's links table, cut down to the columns the "my links, newest first" screen needs.
CREATE TABLE links (
  code       text        PRIMARY KEY,
  long_url   text        NOT NULL,
  owner_id   bigint      NOT NULL,
  created_at timestamptz NOT NULL
);

-- 250,000 links: four in five belong to owner 42 (Arjun's merchant account), one a minute through 2026.
INSERT INTO links
SELECT 'c' || g,
       'https://shop.sangam.example/item/' || g,
       CASE WHEN g % 5 = 0 THEN 7 ELSE 42 END,
       timestamptz '2026-01-01 00:00+05:30' + g * interval '1 minute'
FROM generate_series(1, 250000) AS g;

-- One index serves the screen: equality on owner_id, then the sort order with code as the tie-breaker.
CREATE INDEX links_owner_recent ON links (owner_id, created_at, code);
VACUUM ANALYZE links;

\echo
\echo '== Page 5,001 with OFFSET 100000: read 100,020 rows, keep 20 =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT code, long_url, created_at FROM links
WHERE owner_id = 42
ORDER BY created_at DESC, code DESC
LIMIT 20 OFFSET 100000;

-- The client's cursor carries the sort key of the last row it showed: (created_at, code).
-- Here we look that row up so the script is self-contained.
SELECT created_at AS last_at, code AS last_code
FROM links WHERE owner_id = 42
ORDER BY created_at DESC, code DESC
OFFSET 99999 LIMIT 1 \gset

\echo
\echo '== The same page with a cursor: seek to the last row seen, read 20 =='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT code, long_url, created_at FROM links
WHERE owner_id = 42 AND (created_at, code) < (:'last_at', :'last_code')
ORDER BY created_at DESC, code DESC
LIMIT 20;

\echo
\echo '== Same 20 rows either way? Rows in the OFFSET page that the cursor page lacks: =='
SELECT count(*) AS rows_that_differ FROM (
  (SELECT code FROM links WHERE owner_id = 42
   ORDER BY created_at DESC, code DESC LIMIT 20 OFFSET 100000)
  EXCEPT
  (SELECT code FROM links WHERE owner_id = 42 AND (created_at, code) < (:'last_at', :'last_code')
   ORDER BY created_at DESC, code DESC LIMIT 20)
) AS d;
