create table if not exists payment (
    payment_id text primary key,
    order_id   text not null,
    amount     numeric(12, 2) not null,
    charge_id  text not null
);
create table if not exists idempotency_key (
    key             text primary key,
    fingerprint     text not null,
    status          text not null,            -- IN_PROGRESS, COMPLETED
    response_status int,
    response_body   text,
    created_at      timestamptz not null default now()   -- purge after 24 h
);
