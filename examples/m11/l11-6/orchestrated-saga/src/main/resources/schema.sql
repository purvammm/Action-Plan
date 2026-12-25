-- inventory-service (its own database in production)
create table stock (store text, sku text, units int not null check (units >= 0), primary key (store, sku));
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 10), ('BLR-HSR', 'RR-SKU-0042', 10), ('HYD-GACHI', 'RR-SKU-0042', 10);
create table reservation (order_id text primary key, store text, sku text, quantity int, status text not null);
-- payment-service (its own database in production)
create table payment (order_id text primary key, amount numeric(12, 2) not null, status text not null);
-- order-service: the order, the saga state and a log
create table orders (order_id text primary key, customer text not null, total numeric(12, 2) not null, status text not null);
create table saga (
    order_id   text primary key references orders,
    state      text not null,
    deadline   timestamptz,               -- when PAYMENT_PENDING stops waiting
    updated_at timestamptz not null
);
create index saga_stuck on saga (deadline) where state = 'PAYMENT_PENDING';
create table saga_log (id bigint generated always as identity primary key, order_id text, at timestamptz, entry text);
