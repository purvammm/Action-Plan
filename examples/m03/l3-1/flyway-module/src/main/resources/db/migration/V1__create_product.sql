create table product (
    sku         varchar(20) primary key,
    name        varchar(120) not null,
    price_paise bigint not null check (price_paise > 0)
);

insert into product (sku, name, price_paise) values ('RR-SKU-0042', 'Toned milk 500 ml', 3000);
