-- The catalogue of every Rasoi Rush dark store. Prices in paise (lesson 1.5).
create table product (
    sku         text   primary key,
    name        text   not null,
    category    text   not null,
    price_paise bigint not null check (price_paise > 0)
);
