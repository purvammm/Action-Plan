-- The seven products every lesson uses.
insert into product (sku, name, category, price_paise) values
    ('RR-SKU-0042', 'Toned milk 500 ml', 'dairy', 3000),
    ('RR-SKU-0107', 'Paneer 200 g', 'dairy', 9500),
    ('RR-SKU-0230', 'Brown bread 400 g', 'bakery', 5500),
    ('RR-SKU-0311', 'Curd 400 g', 'dairy', 4500),
    ('RR-SKU-0518', 'Whole wheat atta 5 kg', 'staples', 28500),
    ('RR-SKU-0725', 'Paneer tikka meal kit (serves 2)', 'meal-kits', 24900),
    ('RR-SKU-0866', 'Basmati rice 1 kg', 'staples', 16000);

-- The rest of the dark-store range, generated: 20 brands x 45 items x 10 variants = 9,000
-- products, RR-SKU-1000 to RR-SKU-9999. The brands are fictional; prices are illustrative.
with brand (b, brand_name) as (values
        (0, 'Rasoi Rush Daily'), (1, 'Gharelu'), (2, 'Tarang'), (3, 'Ankur'), (4, 'Basant'),
        (5, 'Chakori'), (6, 'Dhanvi'), (7, 'Ekta Foods'), (8, 'Falgun'), (9, 'Gulmohar'),
        (10, 'Hariyali'), (11, 'Indu'), (12, 'Jharna'), (13, 'Kumud'), (14, 'Lalima'),
        (15, 'Madhuban'), (16, 'Neelkamal'), (17, 'Café Pahadi'), (18, 'Crème Kesar'), (19, 'Parijat')),
    item (i, item_name, category, base_paise) as (values
        (0, 'Toned milk 500 ml', 'dairy', 3000), (1, 'Full cream milk 1 l', 'dairy', 6800),
        (2, 'Paneer 200 g', 'dairy', 9500), (3, 'Curd 400 g', 'dairy', 4500),
        (4, 'Ghee 500 ml', 'dairy', 32000), (5, 'Butter 100 g', 'dairy', 5800),
        (6, 'Cheese slices 200 g', 'dairy', 14500), (7, 'Lassi 200 ml', 'dairy', 2500),
        (8, 'Buttermilk 500 ml', 'dairy', 3000), (9, 'Brown bread 400 g', 'bakery', 5500),
        (10, 'White bread 400 g', 'bakery', 4500), (11, 'Pav 6 pieces', 'bakery', 4000),
        (12, 'Rusk 300 g', 'bakery', 6000), (13, 'Multigrain bread 400 g', 'bakery', 6500),
        (14, 'Whole wheat atta 5 kg', 'staples', 28500), (15, 'Basmati rice 1 kg', 'staples', 16000),
        (16, 'Sona masoori rice 5 kg', 'staples', 42000), (17, 'Toor dal 1 kg', 'staples', 17500),
        (18, 'Moong dal 500 g', 'staples', 9000), (19, 'Besan 500 g', 'staples', 7000),
        (20, 'Poha 500 g', 'staples', 5000), (21, 'Rava 500 g', 'staples', 4500),
        (22, 'Sugar 1 kg', 'staples', 5000), (23, 'Jaggery 500 g', 'staples', 7500),
        (24, 'Salt 1 kg', 'staples', 2800), (25, 'Masala chips 50 g', 'snacks', 2000),
        (26, 'Banana chips 200 g', 'snacks', 8000), (27, 'Aloo bhujia 200 g', 'snacks', 6000),
        (28, 'Jalapeño nachos 150 g', 'snacks', 9900), (29, 'Roasted makhana 100 g', 'snacks', 15000),
        (30, 'Cola 750 ml', 'beverages', 4000), (31, 'Lemon soda 600 ml', 'beverages', 3500),
        (32, 'Mango drink 600 ml', 'beverages', 3800), (33, 'Filter coffee 250 g', 'beverages', 19000),
        (34, 'Masala chai 250 g', 'beverages', 15500), (35, 'Coconut water 200 ml', 'beverages', 4500),
        (36, 'Vanilla ice cream 700 ml', 'desserts', 22000), (37, 'Kesar kulfi 4 pieces', 'desserts', 16000),
        (38, 'Crème caramel 2 cups', 'desserts', 12000), (39, 'Gulab jamun mix 200 g', 'desserts', 9500),
        (40, 'Idli batter 1 kg', 'breakfast', 9000), (41, 'Dosa batter 1 kg', 'breakfast', 9000),
        (42, 'Oats 1 kg', 'breakfast', 19500), (43, 'Cornflakes 475 g', 'breakfast', 18500),
        (44, 'Peanut butter 340 g', 'breakfast', 21000)),
    variant (v, variant_name, price_percent) as (values
        (0, 'Classic', 100), (1, 'Organic', 140), (2, 'Family pack', 180), (3, 'Value pack', 85),
        (4, 'Premium', 150), (5, 'Select', 120), (6, 'Everyday', 95), (7, 'Gold', 135),
        (8, 'Farm fresh', 115), (9, 'Home style', 110))
insert into product (sku, name, category, price_paise)
select 'RR-SKU-' || (1000 + b * 450 + i * 10 + v),
       brand_name || ' ' || variant_name || ' ' || item_name,
       category,
       round(base_paise * price_percent / 10000.0) * 100
from brand cross join item cross join variant;
