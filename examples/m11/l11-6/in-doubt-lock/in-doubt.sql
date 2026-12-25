-- inventory-service's database as a two-phase-commit participant of order-service.
-- This server runs with max_prepared_transactions = 10 (the default, 0, disables 2PC).
create table stock (store text, sku text, units int not null, primary key (store, sku));
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 10);

\echo '== 19:00 phase 1 for RR-PNQ-2027-000123: reserve 2 units and vote yes'
begin;
update stock set units = units - 2 where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';
prepare transaction 'RR-PNQ-2027-000123/inventory';

\echo '== order-service (the coordinator) crashes before phase 2; this session ends too'
\connect
select gid, owner, database from pg_prepared_xacts;
select relation::regclass as locked_table, mode, pid from pg_locks where relation = 'stock'::regclass;

\echo '== 19:01 RR-PNQ-2027-000126 wants 1 unit of the same SKU at the same store'
set lock_timeout = '2s';
update stock set units = units - 1 where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';

\echo '== an operator reads the coordinator log and finishes phase 2 by hand'
commit prepared 'RR-PNQ-2027-000123/inventory';
update stock set units = units - 1 where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';
select units from stock where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';
