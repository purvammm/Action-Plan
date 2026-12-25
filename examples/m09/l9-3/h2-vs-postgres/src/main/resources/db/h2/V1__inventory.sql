-- The same schema "ported" so that H2 accepts it: a second migration to maintain
create table stock (
    sku        varchar(20) not null,
    store_code varchar(12) not null,
    on_hand    int         not null check (on_hand >= 0),
    updated_at timestamp with time zone not null default now(),
    primary key (sku, store_code)
);

create table reservation (
    id           bigint generated always as identity primary key,
    order_number varchar(20) not null,
    sku          varchar(20) not null,
    quantity     int         not null check (quantity > 0),
    status       varchar(10) not null,
    reserved_at  timestamp with time zone not null default now()
);
-- H2 has no partial indexes, so the "one ACTIVE reservation" rule is simply dropped.
