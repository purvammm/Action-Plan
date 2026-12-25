drop table if exists product;
create table product (
    sku   text primary key,
    name  text not null,
    price numeric(12,2) not null
);
insert into product (sku, name, price) values
    ('RR-SKU-0042', 'Toned milk 500 ml', 25.00),
    ('RR-SKU-0107', 'Paneer 200 g', 95.00);
