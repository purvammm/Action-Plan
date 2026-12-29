-- Stock per dark store and SKU. reserved counts units promised to orders that are not yet picked.
create table stock (
    store_code text not null,
    sku        text not null,
    on_hand    int  not null check (on_hand >= 0),
    reserved   int  not null default 0 check (reserved >= 0),
    primary key (store_code, sku),
    check (reserved <= on_hand)
);

-- One reservation per order: a retried command finds the row instead of reserving twice.
create table reservation (
    order_id   text primary key,
    store_code text not null,
    sku        text not null,
    quantity   int  not null check (quantity > 0),
    status     text not null check (status in ('RESERVED', 'RELEASED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (store_code, sku) references stock
);
create index reservation_by_stock on reservation (store_code, sku) where status = 'RESERVED';
