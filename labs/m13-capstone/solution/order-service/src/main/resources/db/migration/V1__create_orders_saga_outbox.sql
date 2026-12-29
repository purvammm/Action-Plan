create sequence order_number;

-- The order as the customer sees it. The Idempotency-Key from the client makes a retried POST
-- return the same order instead of placing a second one.
create table orders (
    order_id        text primary key,               -- RR-PNQ-2026-000123
    idempotency_key text not null unique,
    fingerprint     text not null,
    customer_id     text not null,
    store_code      text not null,
    sku             text not null,
    quantity        int  not null check (quantity > 0),
    vpa             text not null,
    unit_price      numeric(12, 2),                 -- priced by catalogue-service in the first saga step
    total           numeric(12, 2),
    status          text not null check (status in ('PENDING', 'CONFIRMED', 'CANCELLED')),
    reason          text,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

-- The orchestrator's state: which step each order is on, when to try again and when to give up.
create table saga (
    order_id        text primary key references orders,
    state           text not null,
    attempts        int  not null default 0,
    next_attempt_at timestamptz not null,            -- also a lease: nobody else drives the saga before it
    deadline        timestamptz not null,            -- past it, an unfinished saga is compensated
    updated_at      timestamptz not null default now()
);
create index saga_due on saga (next_attempt_at) where state in ('STARTED', 'STOCK_RESERVED', 'PAYMENT_PENDING', 'COMPENSATING');

-- The transactional outbox: events are rows in the same transaction as the state change.
create table outbox (
    id           bigint generated always as identity primary key,
    event_id     uuid not null unique,              -- consumers deduplicate on it
    aggregate_id text not null,                     -- the order ID, also the Kafka key
    event_type   text not null,                     -- OrderPlaced, OrderConfirmed, OrderCancelled
    payload      jsonb not null,
    traceparent  text,                              -- the request's trace, continued by consumers
    created_at   timestamptz not null default now(),
    published_at timestamptz
);
create index outbox_pending on outbox (id) where published_at is null;
