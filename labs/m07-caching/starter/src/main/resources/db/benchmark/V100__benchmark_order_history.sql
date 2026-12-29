-- The benchmark profile only: a month at a busy dark-store cluster, 60,000 orders and about
-- 50,000 reviews, so that an uncached product page costs what it would cost in production.
select setseed(0.27);
select generate_orders(100000, 60000);
select generate_reviews(200);
analyze review;
analyze order_line;
