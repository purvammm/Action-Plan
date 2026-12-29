create table orders (
    order_id text primary key,
    vpa      text not null,
    amount   numeric(12, 2) not null,
    status   text not null                       -- PENDING, CONFIRMED, CANCELLED
);
create table stock (
    store    text not null,
    sku      text not null,
    on_hand  int  not null,
    reserved int  not null default 0,
    primary key (store, sku)
);
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 500, 0), ('BLR-HSR', 'RR-SKU-0107', 500, 0), ('HYD-GACHI', 'RR-SKU-0725', 500, 0);
-- one row per reservation the stock side made (RESERVED, RELEASED)
create table reservation (
    id       bigint generated always as identity primary key,
    order_id text not null,
    store    text not null,
    sku      text not null,
    quantity int  not null,
    status   text not null
);
create table outbox (
    id           bigint generated always as identity primary key,
    event_id     uuid not null unique,
    aggregate_id text not null,
    event_type   text not null,
    payload      jsonb not null,
    created_at   timestamptz not null default now(),
    published_at timestamptz
);
create index outbox_pending on outbox (id) where published_at is null;
create table inbox (event_id uuid primary key, received_at timestamptz not null default now());
