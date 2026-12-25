-- 200,000 Diwali-season orders across the four dark stores, generated deterministically.
\set ON_ERROR_STOP on
\pset footer off
set max_parallel_workers_per_gather = 0;   -- one process per plan, so the plans stay short
set default_statistics_target = 1000;      -- ANALYZE reads every row: same estimates on every run

create table customer_order (
    id          bigint generated always as identity primary key,
    order_no    text not null unique,
    customer_id bigint not null,
    store_code  text not null,
    status      text not null,
    total       numeric(12,2) not null,
    placed_at   timestamptz not null
);
insert into customer_order (order_no, customer_id, store_code, status, total, placed_at)
select format('RR-%s-2027-%s', split_part(store, '-', 1), lpad(g::text, 6, '0')),
       (g * 7919) % 2000 + 1,                                    -- 2,000 customers, 100 orders each
       store,
       case when g > 199800 then 'PLACED' when g % 50 = 0 then 'CANCELLED' else 'DELIVERED' end,
       (30 + g % 500)::numeric(12,2),
       timestamptz '2027-10-01 00:00+05:30' + g * interval '12 seconds'
from generate_series(1, 200000) g,
     lateral (select (array['PNQ-BANER','PNQ-KOTHRUD','BLR-HSR','HYD-GACHI'])[g % 4 + 1] as store) s;
vacuum (analyze) customer_order;
