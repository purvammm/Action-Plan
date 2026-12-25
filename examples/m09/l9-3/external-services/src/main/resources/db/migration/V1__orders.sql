create table orders (
    order_number varchar(20)   primary key,
    customer     varchar(40)   not null,
    total        numeric(12,2) not null check (total > 0),
    status       varchar(16)   not null,
    placed_at    timestamptz   not null
);
