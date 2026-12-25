create table if not exists stock (
    store_code text not null,
    sku        text not null,
    on_hand    integer not null check (on_hand >= 0),
    reserved   integer not null default 0,
    primary key (store_code, sku),
    constraint stock_reserved_within_on_hand check (reserved between 0 and on_hand)
);
create table if not exists stock_movement (
    id         bigint generated always as identity primary key,
    store_code text not null,
    sku        text not null,
    delta      integer not null,
    reason     text not null,
    created_at timestamptz not null default now()
);
