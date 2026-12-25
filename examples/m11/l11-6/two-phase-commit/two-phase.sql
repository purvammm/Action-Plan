-- order-service tries to make "reserve stock" and "record payment" one atomic unit with 2PC
create table stock (store text, sku text, units int, primary key (store, sku));
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 10);

show max_prepared_transactions;

begin;
update stock set units = units - 2 where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';
-- phase 1: promise to commit later, holding the row lock until the coordinator decides
prepare transaction 'rr-pnq-2027-000123-inventory';
rollback;

select count(*) as prepared_transactions from pg_prepared_xacts;
select units from stock where store = 'PNQ-BANER' and sku = 'RR-SKU-0042';
