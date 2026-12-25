create table product (
    sku   text primary key,
    name  text not null,
    price numeric(12,2) not null
);
insert into product values ('RR-SKU-0042', 'Toned milk 500 ml', 30.00), ('RR-SKU-0107', 'Paneer 200 g', 95.00);
