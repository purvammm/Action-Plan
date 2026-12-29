-- inventory-service owns the database "inventory" (database per service, lesson 11.1).
create table stock (
    store    text not null,
    sku      text not null,
    on_hand  int  not null,
    reserved int  not null default 0,
    primary key (store, sku),
    check (reserved >= 0 and on_hand >= reserved)
);
-- One reservation per order: NEW, then RESERVED or REJECTED, then CONFIRMED or RELEASED.
create table reservation (
    order_id   text primary key,
    store      text not null,
    sku        text not null,
    quantity   int  not null check (quantity > 0),
    status     text not null,
    updated_at timestamptz not null default now()
);
create table outbox (
    id           bigint generated always as identity primary key,
    event_id     uuid not null unique,
    topic        text not null,
    aggregate_id text not null,
    event_type   text not null,
    payload      jsonb not null,
    traceparent  text,
    created_at   timestamptz not null default now(),
    published_at timestamptz
);
create index outbox_pending on outbox (id) where published_at is null;
create table inbox (
    consumer    text not null,
    event_id    uuid not null,
    received_at timestamptz not null default now(),
    primary key (consumer, event_id)
);
