-- Orders and their lines. Keys come from pooled sequences (allocationSize 50, lesson 6.1), so one
-- nextval covers 50 new rows. Each line keeps a snapshot of the product name and unit price at
-- the time of the order; product_sku still points at the catalogue row for today's price.
create sequence orders_seq increment by 50;
create sequence order_line_seq increment by 50;

create table orders (
    id                  bigint        primary key,
    order_number        varchar(20)   not null unique,
    store_code          text          not null,
    customer_id         bigint        not null references customer (id),
    delivery_address_id bigint        not null references address (id),
    status              varchar(16)   not null
        check (status in ('PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')),
    placed_at           timestamptz   not null,
    total_amount        numeric(12,2) not null,
    total_currency      varchar(3)    not null,
    version             bigint        not null default 0
);
create index orders_placed_at_idx on orders (placed_at desc, id desc);
create index orders_customer_idx on orders (customer_id);

create table order_line (
    id                  bigint        primary key,
    order_id            bigint        not null references orders (id) on delete cascade,
    line_no             integer       not null,
    product_sku         text          not null references product (sku),
    product_name        text          not null,
    unit_price_amount   numeric(12,2) not null,
    unit_price_currency varchar(3)    not null,
    quantity            integer       not null check (quantity > 0),
    unique (order_id, line_no)
);
create index order_line_product_idx on order_line (product_sku);
