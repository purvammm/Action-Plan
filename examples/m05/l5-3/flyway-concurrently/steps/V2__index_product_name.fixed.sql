-- Safe to re-run after a failed or killed attempt, which leaves an INVALID index behind.
drop index concurrently if exists product_name_idx;
create index concurrently product_name_idx on product (name);
