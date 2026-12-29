-- Orders and their lines. Prices in paise, copied from catalogue-service when the order is placed.
create sequence order_number_seq;

create table orders (
    order_ref   text        primary key,
    customer    text        not null,
    store_code  text        not null,
    total_paise bigint      not null check (total_paise > 0),
    status      text        not null,
    collect_ref text,
    created_at  timestamptz not null default now()
);

create table order_line (
    order_ref   text   not null references orders (order_ref),
    line_no     int    not null,
    sku         text   not null,
    quantity    int    not null check (quantity > 0),
    price_paise bigint not null,
    primary key (order_ref, line_no)
);
