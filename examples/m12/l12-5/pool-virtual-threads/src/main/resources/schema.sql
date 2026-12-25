drop table if exists orders;
create table orders (
    order_id    text primary key,
    customer    text not null,
    total_paise bigint not null,
    placed_at   timestamptz not null
);
insert into orders
select 'RR-PNQ-2027-' || lpad(n::text, 6, '0'), (array['ananya', 'rohan', 'meera'])[1 + n % 3],
       3000 * (1 + n % 7), now() - n * interval '1 hour'
from generate_series(1, 300) as n;
