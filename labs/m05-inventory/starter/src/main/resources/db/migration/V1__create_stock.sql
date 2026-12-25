-- One row per dark store and SKU. on_hand is what is on the shelf; reserved is what has been
-- promised to orders that are not picked yet. available = on_hand - reserved.
create table stock (
    store_code text    not null,
    sku        text    not null,
    on_hand    integer not null check (on_hand >= 0),
    reserved   integer not null default 0,
    primary key (store_code, sku),
    constraint stock_reserved_within_on_hand check (reserved between 0 and on_hand)
);
