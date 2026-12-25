-- Rasoi Rush catalogue and inventory tables on PostgreSQL 19.
\set ON_ERROR_STOP on
\pset footer off

create table store (
    code text primary key,
    city text not null
);

create table product (
    sku        text primary key check (sku ~ '^RR-SKU-[0-9]{4}$'),
    name       text not null,
    price      numeric(12,2) not null check (price > 0),     -- rupees, exact
    attributes jsonb not null default '{}'
);

create table stock (
    store_code text not null references store (code),
    sku        text not null references product (sku),
    on_hand    integer not null check (on_hand >= 0),
    reserved   integer not null default 0,
    primary key (store_code, sku),                          -- composite key
    constraint stock_reserved_within_on_hand check (reserved between 0 and on_hand)
);

create table customer_order (
    id         uuid primary key default uuidv7(),           -- time-ordered UUID
    order_no   text not null unique,
    customer   text not null,
    store_code text not null references store (code),
    total      numeric(12,2) not null check (total >= 0),
    placed_at  timestamptz not null default now()           -- an instant, not a wall-clock time
);

insert into store values ('PNQ-BANER', 'Pune'), ('PNQ-KOTHRUD', 'Pune'),
                         ('BLR-HSR', 'Bengaluru'), ('HYD-GACHI', 'Hyderabad');
insert into product values
    ('RR-SKU-0042', 'Toned milk 500 ml', 30.00, '{"diet": "veg", "pack_ml": 500, "brand": "Rasoi Fresh"}'),
    ('RR-SKU-0107', 'Paneer 200 g', 95.00, '{"diet": "veg", "pack_g": 200, "chilled": true}');
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 20, 0);

\echo '== 1. numeric is exact; double precision is not'
select 0.10::float8 + 0.20::float8 = 0.30::float8 as float8_equal,
       0.10::numeric + 0.20::numeric = 0.30::numeric as numeric_equal;

\echo '== 2. numeric(12,2) rounds half away from zero on input (Java code uses HALF_EVEN)'
select 2.345::numeric(12,2) as "2.345 stored", 2.355::numeric(12,2) as "2.355 stored";

\echo '== 3. timestamptz stores an instant; timestamp silently drops the offset'
set time zone 'Asia/Kolkata';
insert into customer_order (order_no, customer, store_code, total, placed_at)
values ('RR-PNQ-2027-000123', 'Ananya', 'PNQ-BANER', 90.00, '2027-10-25 20:00:00+05:30');
select placed_at as "timestamptz, session in IST",
       '2027-10-25 20:00:00+05:30'::timestamp as "same literal as timestamp"
from customer_order;
set time zone 'UTC';
select placed_at as "timestamptz, session in UTC" from customer_order;

\echo '== 4. uuidv7() keys are version 7 and rise with time; gen_random_uuid() keys are version 4 and random'
select 'uuidv7()' as generator, min(uuid_extract_version(u)) as version,
       bool_and(u > prev) as always_increasing
from (select u, lag(u) over (order by g) as prev
      from (select g, uuidv7() as u from generate_series(1, 1000) g) s) t
union all
select 'gen_random_uuid()', min(uuid_extract_version(u)), bool_and(u > prev)
from (select u, lag(u) over (order by g) as prev
      from (select g, gen_random_uuid() as u from generate_series(1, 1000) g) s) t;

create table key_v4 (id uuid primary key);
create table key_v7 (id uuid primary key);
insert into key_v4 select gen_random_uuid() from generate_series(1, 100000);
insert into key_v7 select uuidv7() from generate_series(1, 100000);
select 'random v4 keys' as primary_key, pg_size_pretty(pg_relation_size('key_v4_pkey')) as index_size
union all
select 'time-ordered v7 keys', pg_size_pretty(pg_relation_size('key_v7_pkey'));

\echo '== 5. jsonb stores parsed JSON: key order is not kept and the last duplicate key wins'
select '{"pack_ml": 500, "diet": "veg", "pack_ml": 1000}'::jsonb as attributes;
select sku, name, attributes ->> 'pack_ml' as pack_ml
from product where attributes @> '{"diet": "veg", "pack_ml": 500}';

\echo '== 6. Constraints turn bad writes into errors with an SQLSTATE'
\set ON_ERROR_STOP off
-- the Diwali-sale bug: a 21st reservation against 20 packs on hand
update stock set reserved = 21 where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0042';
\echo SQLSTATE :LAST_ERROR_SQLSTATE
insert into stock values ('PNQ-BANER', 'RR-SKU-9999', 5, 0);
\echo SQLSTATE :LAST_ERROR_SQLSTATE
insert into customer_order (order_no, customer, store_code, total)
values ('RR-PNQ-2027-000123', 'Rohan', 'BLR-HSR', 45.00);
\echo SQLSTATE :LAST_ERROR_SQLSTATE
insert into product (sku, name, price) values ('RR-SKU-0099', 'Curd 400 g', null);
\echo SQLSTATE :LAST_ERROR_SQLSTATE
