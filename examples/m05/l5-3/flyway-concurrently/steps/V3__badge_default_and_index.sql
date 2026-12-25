alter table product alter column badge set default 'NEW';
create index concurrently product_badge_idx on product (badge);
