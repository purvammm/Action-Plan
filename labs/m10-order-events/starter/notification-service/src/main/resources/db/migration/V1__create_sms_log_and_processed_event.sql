-- The side effect: one row per SMS handed to the provider.
create table sms_log (
    id         bigint generated always as identity primary key,
    order_id   text not null,
    event_id   uuid not null,
    phone      text not null,
    message    text not null,
    queued_at  timestamptz not null default now()
);
create index sms_log_order on sms_log (order_id);

-- The idempotency record: which events this consumer has already applied (lesson 10.4).
-- Cleaned after 14 days in production, longer than any replay window.
create table processed_event (
    consumer     text not null,
    event_id     uuid not null,
    processed_at timestamptz not null default now(),
    primary key (consumer, event_id)
);
