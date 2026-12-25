drop table if exists product;
create table product (
    sku     text primary key,
    name    text not null,
    price   numeric(12,2) not null,
    version bigint not null
);
insert into product (sku, name, price, version) values ('RR-SKU-0042', 'Toned milk 500 ml', 30.00, 1);
