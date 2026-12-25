-- Builds the index without blocking writes to product. Cannot run inside a transaction.
create index concurrently product_name_idx on product (name);
