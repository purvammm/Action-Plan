-- One payment per order. The order ID is the Idempotency-Key that payment-service sends to PaySetu,
-- so every retry, from any caller, reaches PaySetu as the same charge.
create table payment (
    order_id        text primary key,
    idempotency_key text not null unique,
    fingerprint     text not null,              -- orderId|vpa|amount: what "the same request" means
    vpa             text not null,
    amount          numeric(12, 2) not null check (amount > 0),
    status          text not null check (status in ('PENDING', 'CAPTURED', 'DECLINED', 'REFUNDED')),
    charge_id       text,
    attempts        int not null default 0,     -- calls made to PaySetu for this payment
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
