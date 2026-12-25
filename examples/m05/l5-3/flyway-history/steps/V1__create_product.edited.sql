create table product (
    sku   text primary key check (sku ~ '^RR-SKU-[0-9]{4}$'),
    name  varchar(200) not null,
    price numeric(12,2) not null check (price > 0)
);
