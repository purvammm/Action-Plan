-- Launch week: what the v2 product needs, the version behind every ETag, and the rest of the
-- launch catalogue. Prices, MRPs and GSTINs are illustrative; the GSTINs are fictional but carry
-- valid check characters.
alter table product
    add column pack_size      text,
    add column mrp            numeric(12,2) check (mrp > 0),
    add column supplier_gstin text,
    -- Bumped by every update; the strong ETag "v<version>" is taken from it (lesson 4.7).
    add column version        bigint        not null default 1,
    add column updated_at     timestamptz   not null default now();

update product p set pack_size = v.pack_size, mrp = v.mrp, supplier_gstin = '27AABFM2027Q1Z3'
from (values
    ('RR-SKU-0042', '500 ml', 32.00),
    ('RR-SKU-0107', '200 g', 100.00),
    ('RR-SKU-0230', '400 g', 60.00),
    ('RR-SKU-0311', '400 g', 50.00),
    ('RR-SKU-0518', '5 kg', 310.00),
    ('RR-SKU-0725', 'serves 2', 249.00),
    ('RR-SKU-0866', '1 kg', 180.00)) as v(sku, pack_size, mrp)
where p.sku = v.sku;

insert into product (sku, name, category, price, pack_size, mrp, supplier_gstin) values
    ('RR-SKU-0043', 'Full cream milk 500 ml', 'dairy', 34.00, '500 ml', 35.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0044', 'Buffalo milk 1 l', 'dairy', 74.00, '1 l', 76.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0108', 'Malai paneer 500 g', 'dairy', 220.00, '500 g', 230.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0150', 'Butter 100 g', 'dairy', 58.00, '100 g', 60.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0151', 'Cow ghee 500 ml', 'dairy', 330.00, '500 ml', 350.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0312', 'Greek yoghurt 100 g', 'dairy', 40.00, '100 g', 45.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0313', 'Buttermilk 500 ml', 'dairy', 20.00, '500 ml', 20.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0231', 'Multigrain bread 400 g', 'bakery', 65.00, '400 g', 70.00, '29AAGCR4375J1ZU'),
    ('RR-SKU-0232', 'Pav, pack of 6', 'bakery', 30.00, '6 pieces', 30.00, '29AAGCR4375J1ZU'),
    ('RR-SKU-0233', 'Rusk 300 g', 'bakery', 60.00, '300 g', 65.00, '29AAGCR4375J1ZU'),
    ('RR-SKU-0519', 'Toor dal 1 kg', 'staples', 165.00, '1 kg', 180.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0520', 'Moong dal 500 g', 'staples', 75.00, '500 g', 80.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0521', 'Chana dal 1 kg', 'staples', 110.00, '1 kg', 120.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0522', 'Sugar 1 kg', 'staples', 48.00, '1 kg', 50.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0523', 'Jaggery 500 g', 'staples', 55.00, '500 g', 60.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0524', 'Iodised salt 1 kg', 'staples', 28.00, '1 kg', 28.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0525', 'Sunflower oil 1 l', 'staples', 155.00, '1 l', 170.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0526', 'Poha 500 g', 'staples', 45.00, '500 g', 50.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0527', 'Rava 500 g', 'staples', 38.00, '500 g', 40.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0528', 'Besan 500 g', 'staples', 62.00, '500 g', 65.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0867', 'Sona masoori rice 5 kg', 'staples', 340.00, '5 kg', 375.00, '27AAICS1830B1ZQ'),
    ('RR-SKU-0726', 'Dal makhani meal kit (serves 2)', 'meal-kits', 229.00, 'serves 2', 229.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0727', 'Veg biryani meal kit (serves 2)', 'meal-kits', 269.00, 'serves 2', 269.00, '27AABFM2027Q1Z3'),
    ('RR-SKU-0901', 'Onions 1 kg', 'vegetables', 40.00, '1 kg', 45.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0902', 'Tomatoes 500 g', 'vegetables', 25.00, '500 g', 30.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0903', 'Potatoes 1 kg', 'vegetables', 35.00, '1 kg', 40.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0904', 'Coriander, 1 bunch', 'vegetables', 15.00, '1 bunch', 15.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0905', 'Green chillies 100 g', 'vegetables', 10.00, '100 g', 12.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0951', 'Bananas, 6 pieces', 'fruits', 48.00, '6 pieces', 50.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0952', 'Alphonso mangoes, 6 pieces', 'fruits', 450.00, '6 pieces', 500.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0953', 'Pomegranate 500 g', 'fruits', 120.00, '500 g', 130.00, '27AACFV7795K1ZC'),
    ('RR-SKU-0601', 'Masala chai tea 250 g', 'beverages', 145.00, '250 g', 160.00, '33AAECK4521M1ZK');

-- GET /products?category=dairy lists by name within a category; the SKU breaks ties.
create index product_category_name_sku on product (category, name, sku);
