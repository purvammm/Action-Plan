-- The production migration (PostgreSQL)
create table stock (
    sku        varchar(20) not null,
    store_code varchar(12) not null,
    on_hand    int         not null check (on_hand >= 0),
    updated_at timestamptz not null default now(),
    primary key (sku, store_code)
);

create table reservation (
    id           bigint generated always as identity primary key,
    order_number varchar(20) not null,
    sku          varchar(20) not null,
    quantity     int         not null check (quantity > 0),
    status       varchar(10) not null,
    reserved_at  timestamptz not null default now()
);

-- At most one ACTIVE reservation per order line; released ones may pile up.
create unique index one_active_reservation on reservation (order_number, sku) where status = 'ACTIVE';
