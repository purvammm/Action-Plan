-- For next week's "my orders" screen: a customer's orders, newest first.
create index orders_customer_created on orders (customer, created_at desc);
