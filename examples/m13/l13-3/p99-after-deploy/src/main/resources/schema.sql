create sequence if not exists order_no_seq;
create table if not exists customer_order (
    order_no     text primary key,
    customer     text not null,
    amount_paise bigint not null,
    status       text not null,
    payment_ref  text,
    created_at   timestamptz not null default now()
);
