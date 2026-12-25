-- How many bytes does one SangamLink row really take in PostgreSQL, and how much do its indexes add?
-- Run with: psql -X -q -f link_sizes.sql   (connection settings from PGHOST, PGPORT, PGUSER, PGDATABASE)
\pset footer off

CREATE TABLE links (
    code       text        PRIMARY KEY,          -- 7-character short code
    long_url   text        NOT NULL,             -- the destination, about 105 characters here
    owner_id   bigint      NOT NULL,
    created_at timestamptz NOT NULL,
    expires_at timestamptz                       -- NULL for links that never expire
);
-- "My links, newest first" (lesson 1.5) needs a second index.
CREATE INDEX links_owner_created ON links (owner_id, created_at DESC);

-- 200,000 links from 10,000 owners; codes are unique 7-digit hex numbers.
INSERT INTO links (code, long_url, owner_id, created_at)
SELECT lpad(to_hex(g), 7, '0'),
       'https://www.sangam.example/offers/' || md5(g::text) || '?utm_source=chat&utm_campaign=diwali-' || (g % 50),
       (g % 10000) + 1,
       timestamptz '2027-01-01 00:00:00+05:30' + g * interval '13 seconds'
FROM generate_series(1, 200000) AS g;

VACUUM ANALYZE links;

SELECT count(*)                                                      AS rows,
       round(avg(octet_length(long_url)))                            AS avg_url_bytes,
       pg_size_pretty(pg_relation_size('links'))                     AS table_size,
       pg_size_pretty(pg_indexes_size('links'))                      AS index_size,
       round(pg_relation_size('links')::numeric / count(*))          AS table_bytes_per_row,
       round(pg_indexes_size('links')::numeric / count(*))           AS index_bytes_per_row,
       round(100.0 * pg_indexes_size('links') / pg_relation_size('links')) AS index_overhead_pct
FROM links;

-- Each index on its own.
SELECT indexrelid::regclass                                          AS index,
       pg_size_pretty(pg_relation_size(indexrelid))                  AS size,
       round(pg_relation_size(indexrelid)::numeric / 200000)         AS bytes_per_row
FROM pg_index
WHERE indrelid = 'links'::regclass
ORDER BY 1;
