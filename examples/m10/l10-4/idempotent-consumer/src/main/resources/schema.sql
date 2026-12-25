-- The side effect: one row per SMS handed to the provider
create table if not exists sms_log (
    id         bigint generated always as identity primary key,
    consumer   text not null,
    order_id   text not null,
    event_id   uuid not null,
    queued_at  timestamptz not null default now()
);
-- The idempotency record: which events each consumer has already applied
create table if not exists processed_event (
    consumer     text not null,
    event_id     uuid not null,
    processed_at timestamptz not null default now(),
    primary key (consumer, event_id)
);
