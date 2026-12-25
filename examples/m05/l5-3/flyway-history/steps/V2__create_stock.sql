create table stock (
    store_code text not null,
    sku        text not null references product (sku),
    on_hand    integer not null check (on_hand >= 0),
    reserved   integer not null default 0 check (reserved between 0 and on_hand),
    primary key (store_code, sku)
);
insert into product values ('RR-SKU-0042', 'Toned milk 500 ml', 30.00);
insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 20, 0);
