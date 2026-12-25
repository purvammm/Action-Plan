create table if not exists orders (order_id text primary key, customer text not null, total numeric(12, 2) not null);
create table if not exists sms_log (order_id text not null, phone text not null);
create table if not exists loyalty_points (order_id text primary key, points int not null);
