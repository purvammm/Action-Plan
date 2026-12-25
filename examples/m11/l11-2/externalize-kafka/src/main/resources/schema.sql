create table if not exists orders (order_id text primary key, customer text not null, total numeric(12, 2) not null);
