-- POST /orders remembers the client's Idempotency-Key (lesson 11.5). Adding a nullable column is
-- quick, but it needs a short exclusive lock on orders: give up after 5 s instead of queueing every
-- checkout behind a long transaction.
set lock_timeout = '5s';

alter table orders add column idempotency_key text;
