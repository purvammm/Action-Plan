-- order-service's orders. customer_id holds the owner's Keycloak "sub" claim: a stable user ID,
-- unlike preferred_username or email, which can change (lesson 8.5). text, so any issuer's
-- subject format fits.
create table orders (
    order_number  varchar(20)   primary key,
    customer_id   text          not null,
    store_code    text          not null,
    status        varchar(16)   not null,
    total         numeric(12,2) not null,
    deliver_to    text          not null,
    delivery_note text,
    placed_at     timestamptz   not null
);
create index orders_customer_idx on orders (customer_id, placed_at desc);
