\set ON_ERROR_STOP on
\pset footer off
-- Statistics are flushed when a statement ends; this makes the next read see them.
\set flush 'do $$ begin perform pg_stat_force_next_flush(); end $$;'
:flush
select data_file as original_file from table_state('customer_order') \gset

\echo '== 0. The one-step change: ALTER COLUMN TYPE rewrites every row, holding the strongest lock'
begin;
alter table customer_order alter column total type bigint using (total * 100)::bigint;
select data_file <> :original_file as rewritten, strongest_lock('customer_order') as lock_until_commit
from table_state('customer_order');
rollback;

\echo '== 1. Expand: add a nullable column (a catalogue change)'
:flush
select full_scans as scans from table_state('customer_order') \gset
begin;
alter table customer_order add column total_paise bigint;
select strongest_lock('customer_order') as lock \gset
commit;
:flush
select data_file <> :original_file as rewritten, :'lock' as lock_until_commit, full_scans - :scans as full_scans
from table_state('customer_order');

\echo '== 2. Old versions still write rupees: a trigger derives paise for every row they touch'
create function customer_order_paise() returns trigger language plpgsql as $$
begin
    new.total_paise := round(new.total * 100);
    return new;
end $$;
create trigger customer_order_paise before insert or update of total on customer_order
    for each row execute function customer_order_paise();
insert into customer_order (order_no, store_code, total)
values ('RR-PNQ-2027-200001', 'PNQ-BANER', 90.00) returning order_no, total, total_paise;

\echo '== 3. Backfill the old rows in batches of 50,000, committing after each batch'
do $$
declare
    batch int := 0;
    n     bigint;
begin
    loop
        update customer_order set total_paise = round(total * 100)
        where id in (select id from customer_order
                     where total_paise is null order by id limit 50000);
        get diagnostics n = row_count;
        exit when n = 0;
        batch := batch + 1;
        raise notice 'batch %: % rows', batch, n;
        commit;   -- row locks released and progress kept after every batch
    end loop;
end $$;
select count(*) filter (where total_paise is null) as rows_left,
       count(*) filter (where total_paise <> round(total * 100)) as mismatches
from customer_order;

\echo '== 4. NOT NULL without a long scan under ACCESS EXCLUSIVE'
:flush
select full_scans as s0 from table_state('customer_order') \gset
begin;
alter table customer_order alter column total_paise set not null;
select strongest_lock('customer_order') as l1 \gset
rollback;
:flush
select full_scans as s1 from table_state('customer_order') \gset
begin;
alter table customer_order add constraint total_paise_not_null check (total_paise is not null) not valid;
select strongest_lock('customer_order') as l2 \gset
commit;
:flush
select full_scans as s2 from table_state('customer_order') \gset
begin;
alter table customer_order validate constraint total_paise_not_null;
select strongest_lock('customer_order') as l3 \gset
commit;
:flush
select full_scans as s3 from table_state('customer_order') \gset
begin;
alter table customer_order alter column total_paise set not null;
select strongest_lock('customer_order') as l4 \gset
commit;
:flush
select full_scans as s4 from table_state('customer_order') \gset
alter table customer_order drop constraint total_paise_not_null;
select 'set not null, straight away (rolled back)' as step, :'l1' as lock, :s1 - :s0 as full_scans
union all select 'add constraint ... check ... not valid', :'l2', :s2 - :s1
union all select 'validate constraint', :'l3', :s3 - :s2
union all select 'set not null, after the check', :'l4', :s4 - :s3;

\echo '== 5. Contract, a release later, when no running version reads rupees'
drop trigger customer_order_paise on customer_order;
drop function customer_order_paise();
alter table customer_order drop column total;
select data_file <> :original_file as rewritten from table_state('customer_order');
select column_name, data_type, is_nullable from information_schema.columns
where table_name = 'customer_order' and column_name like 'total%';
