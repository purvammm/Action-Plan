create sequence orders_seq increment by 50;
create sequence order_number_seq start with 123;

create table orders (
    id                bigint primary key,
    order_number      varchar(20)   not null unique,
    customer          varchar(40)   not null,
    store_code        varchar(12)   not null,
    total             numeric(12,2) not null,
    status            varchar(16)   not null,
    placed_at         timestamptz   not null,
    payment_reference varchar(40)
);
