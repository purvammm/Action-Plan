drop table if exists store_price;
create table store_price (
    store         text not null,
    sku           text not null,
    price         numeric(12,2) not null,
    fencing_token bigint not null default 0,   -- the highest token this row has accepted
    primary key (store, sku)
);
