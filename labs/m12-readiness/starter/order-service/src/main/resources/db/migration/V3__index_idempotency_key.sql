-- A unique index on a busy table, built CONCURRENTLY so that checkouts keep writing while it
-- builds. CONCURRENTLY cannot run inside a transaction: Flyway sees that and runs this script on
-- its own, which is why it is alone in its file.
create unique index concurrently if not exists orders_idempotency_key on orders (idempotency_key);
