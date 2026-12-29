-- The Rasoi Rush catalogue: the seven canonical products (prices are illustrative).
create table product (
    sku      text          primary key check (sku ~ '^RR-SKU-[0-9]{4}$'),
    name     text          not null,
    category text          not null,
    price    numeric(12,2) not null check (price > 0)
);
-- GET /products lists by name, with the SKU as a tie-breaker, so the order is stable.
create index product_name_sku on product (name, sku);

insert into product (sku, name, category, price) values
    ('RR-SKU-0042', 'Toned milk 500 ml', 'dairy', 30.00),
    ('RR-SKU-0107', 'Paneer 200 g', 'dairy', 95.00),
    ('RR-SKU-0230', 'Brown bread 400 g', 'bakery', 55.00),
    ('RR-SKU-0311', 'Curd 400 g', 'dairy', 45.00),
    ('RR-SKU-0518', 'Whole wheat atta 5 kg', 'staples', 285.00),
    ('RR-SKU-0725', 'Paneer tikka meal kit (serves 2)', 'meal-kits', 249.00),
    ('RR-SKU-0866', 'Basmati rice 1 kg', 'staples', 160.00);
