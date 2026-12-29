-- For next week's "my orders" screen: a customer's orders, newest first. Built CONCURRENTLY, so
-- that checkouts keep writing to orders while the index builds; alone in its file, because
-- CONCURRENTLY cannot run inside a transaction.
create index concurrently if not exists orders_customer_created on orders (customer, created_at desc);
