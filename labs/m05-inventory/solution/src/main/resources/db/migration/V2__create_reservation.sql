-- One row per confirmed reservation. The sum of quantity per store and SKU must always equal
-- stock.reserved: the flash-sale test checks exactly that after every run.
create table reservation (
    id         bigint generated always as identity primary key,
    store_code text        not null,
    sku        text        not null,
    quantity   integer     not null check (quantity > 0),
    order_ref  text        not null,
    created_at timestamptz not null default now(),
    foreign key (store_code, sku) references stock (store_code, sku)
);
create index reservation_stock_idx on reservation (store_code, sku);
