-- order-service owns the database "orders".
create table orders (
    order_id   text primary key,
    customer   text not null,
    vpa        text not null,
    store      text not null,
    sku        text not null,
    quantity   int  not null,
    total      numeric(12, 2) not null,
    status     text not null,                           -- PENDING, CONFIRMED, CANCELLED
    created_at timestamptz not null default now()
);
-- One saga per order (lesson 11.6): its state, the deadline of a waiting state, and the trace it continues.
create table saga (
    order_id    text primary key references orders,
    state       text not null,
    deadline    timestamptz,
    traceparent text,
    updated_at  timestamptz not null default now()
);
create index saga_open on saga (state, updated_at) where state not in ('COMPLETED', 'CANCELLED', 'REFUNDED');
create table saga_log (
    id         bigint generated always as identity primary key,
    order_id   text not null,
    at         timestamptz not null default now(),
    from_state text not null,
    to_state   text not null,
    why        text not null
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
