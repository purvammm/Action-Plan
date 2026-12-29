-- order-service's orders. Order numbers come from one sequence, formatted per city by
-- SequenceOrderNumbers (RR-PNQ-2027-000123).
create sequence order_number_seq start with 123;

create table orders (
    order_number varchar(20)   primary key,
    customer     text          not null,
    store_code   text          not null,
    total        numeric(12,2) not null check (total > 0),
    status       varchar(16)   not null
        check (status in ('PAYMENT_PENDING', 'CONFIRMED', 'CANCELLED', 'REFUND_DUE')),
    placed_at    timestamptz   not null,
    promised_by  timestamptz   not null
);
