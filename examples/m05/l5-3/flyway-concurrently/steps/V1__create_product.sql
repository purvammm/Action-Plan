create table product (
    sku   text primary key,
    name  varchar(100) not null,
    price numeric(12,2) not null,
    badge text
);
insert into product (sku, name, price)
select format('RR-SKU-%s', lpad(g::text, 4, '0')), format('Product %s', g), 30 + g % 200
from generate_series(1, 5000) g;
