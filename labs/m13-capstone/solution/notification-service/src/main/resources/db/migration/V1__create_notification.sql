-- The inbox and the record of what was sent: one row per event ID, so a redelivered event
-- (a relay that crashed after publishing, a consumer that crashed before committing) sends nothing.
create table notification (
    event_id    uuid primary key,
    order_id    text not null,
    event_type  text not null,
    customer_id text not null,
    message     text not null,
    sent_at     timestamptz not null default now()
);
create index notification_by_order on notification (order_id);
