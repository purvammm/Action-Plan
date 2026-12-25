-- 200,000 orders with the total in rupees, as order-service has stored it since launch.
\set ON_ERROR_STOP on
\pset footer off
create table customer_order (
    id         bigint generated always as identity primary key,
    order_no   text not null unique,
    store_code text not null,
    total      numeric(12,2) not null,
    placed_at  timestamptz not null default now()
);
insert into customer_order (order_no, store_code, total)
select format('RR-PNQ-2027-%s', lpad(g::text, 6, '0')), 'PNQ-BANER', (30 + g % 500)::numeric(12,2)
from generate_series(1, 200000) g;
vacuum (analyze) customer_order;

-- What a schema change did to the table: a new data file means every row was rewritten;
-- full_scans counts sequential scans of the table (validation scans included).
create function table_state(t regclass) returns table (data_file oid, full_scans bigint)
language sql as $$
  select c.relfilenode, s.seq_scan from pg_class c join pg_stat_user_tables s on s.relid = c.oid
  where c.oid = t $$;
-- The strongest table lock this session holds right now.
create function strongest_lock(t regclass) returns text language sql as $$
  select mode from pg_locks where relation = t and pid = pg_backend_pid() and granted
  order by case mode when 'AccessExclusiveLock' then 8 when 'ExclusiveLock' then 7
                     when 'ShareRowExclusiveLock' then 6 when 'ShareLock' then 5
                     when 'ShareUpdateExclusiveLock' then 4 when 'RowExclusiveLock' then 3
                     when 'RowShareLock' then 2 else 1 end desc
  limit 1 $$;
