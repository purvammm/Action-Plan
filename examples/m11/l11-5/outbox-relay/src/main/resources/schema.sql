-- order-service
create table if not exists orders (order_id text primary key);
create table if not exists sku (sku text primary key);
insert into sku values ('RR-SKU-0042') on conflict do nothing;
create table if not exists order_line (order_id text not null references orders, sku text not null references sku,
                                       quantity int not null check (quantity > 0));
create table if not exists outbox (
    id           bigint generated always as identity primary key,  -- relay order
    event_id     uuid not null unique,                             -- consumers deduplicate on it
    aggregate_id text not null,                                    -- becomes the Kafka key
    event_type   text not null,
    payload      jsonb not null,
    created_at   timestamptz not null default now(),
    published_at timestamptz                                       -- null = not yet relayed
);
create index if not exists outbox_pending on outbox (id) where published_at is null;
-- inventory-service (its own database in production)
create table if not exists inbox (consumer text not null, event_id uuid not null, primary key (consumer, event_id));
create table if not exists reservation (order_id text not null);
