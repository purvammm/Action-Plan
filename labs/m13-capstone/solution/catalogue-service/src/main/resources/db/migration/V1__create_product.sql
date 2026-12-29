create table product (
    sku        text primary key,
    name       text not null,
    price      numeric(12, 2) not null check (price > 0),     -- rupees; illustrative prices
    updated_at timestamptz not null default now()
);

insert into product (sku, name, price) values
    ('RR-SKU-0042', 'Toned milk 500 ml', 30.00),
    ('RR-SKU-0107', 'Paneer 200 g', 95.00),
    ('RR-SKU-0230', 'Brown bread 400 g', 55.00),
    ('RR-SKU-0311', 'Curd 400 g', 45.00),
    ('RR-SKU-0518', 'Whole wheat atta 5 kg', 285.00),
    ('RR-SKU-0725', 'Paneer tikka meal kit (serves 2)', 249.00),
    ('RR-SKU-0866', 'Basmati rice 1 kg', 160.00);
