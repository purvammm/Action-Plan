-- Needs shared_preload_libraries = 'pg_stat_statements' in postgresql.conf (see the Docker tab).
create extension pg_stat_statements;
\pset footer off

-- Diwali evening: 300 customers open their order history.
\o /dev/null
select pg_stat_statements_reset();
select format('select order_no, total, placed_at from customer_order
               where customer_id = %s order by placed_at desc limit 20', g)
from generate_series(1, 300) g \gexec
\o

\echo '== 1. The top statement by total time, read from pg_stat_statements'
select calls, rows, (shared_blks_hit + shared_blks_read) / calls as blocks_per_call,
       lpad(round(mean_exec_time::numeric, 3)::text, 7) as mean_ms,
       regexp_replace(query, '\s+', ' ', 'g') as query
from pg_stat_statements
where query like 'select order_no%'
order by total_exec_time desc limit 1;

\echo '== 2. After adding the composite index, the same traffic again'
create index customer_order_customer_idx on customer_order (customer_id, placed_at desc);
\o /dev/null
select pg_stat_statements_reset();
select format('select order_no, total, placed_at from customer_order
               where customer_id = %s order by placed_at desc limit 20', g)
from generate_series(1, 300) g \gexec
\o
select calls, rows, (shared_blks_hit + shared_blks_read) / calls as blocks_per_call,
       lpad(round(mean_exec_time::numeric, 3)::text, 7) as mean_ms,
       regexp_replace(query, '\s+', ' ', 'g') as query
from pg_stat_statements
where query like 'select order_no%'
order by total_exec_time desc limit 1;
