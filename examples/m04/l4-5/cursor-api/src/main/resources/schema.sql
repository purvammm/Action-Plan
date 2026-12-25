DROP TABLE IF EXISTS product;
CREATE TABLE product (
  sku         text PRIMARY KEY,
  name        text          NOT NULL,
  price       numeric(10,2) NOT NULL,
  badge       text
);
-- The list order is (name, sku): sku makes it unique, so the cursor is never ambiguous.
CREATE INDEX product_name_sku ON product (name, sku);
