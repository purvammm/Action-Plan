-- payment-service owns the database "payments".
create table idempotency_key (
    key           text primary key,
    fingerprint   text not null,
    status        text not null,                          -- IN_PROGRESS, COMPLETED
    response_body text,
    created_at    timestamptz not null default now()      -- purge after 24 h in production
);
-- One payment per order: CAPTURED, DECLINED, PENDING (no final answer yet), UNAVAILABLE or REFUNDED.
create table payment (
    order_id          text primary key,
    charge_key        text not null,
    vpa               text not null,
    amount            numeric(12, 2) not null,
    status            text not null,
    paysetu_charge_id text,
    traceparent       text,
    updated_at        timestamptz not null default now()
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
