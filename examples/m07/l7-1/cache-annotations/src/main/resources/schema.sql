drop table if exists product;
create table product (
    sku    text primary key,
    name   text not null,
    price  numeric(12,2) not null,
    listed boolean not null default true
);
insert into product (sku, name, price) values
    ('RR-SKU-0042', 'Toned milk 500 ml', 30.00),
    ('RR-SKU-0107', 'Paneer 200 g', 95.00),
    ('RR-SKU-0311', 'Curd 400 g', 38.00);
