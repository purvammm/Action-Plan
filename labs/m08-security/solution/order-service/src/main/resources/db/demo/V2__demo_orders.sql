-- The lab's demo orders. The customer IDs are the user IDs fixed in
-- labs/infra/keycloak/rasoi-rush-realm.json: ananya, rohan and meera.
insert into orders (order_number, customer_id, store_code, status, total, deliver_to, placed_at) values
    ('RR-PNQ-2027-000123', '8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042', 'PNQ-BANER', 'DELIVERED', 85.00,
     'Flat 12, Sai Residency, Baner, Pune 411045', '2027-10-25T13:40:00Z'),
    ('RR-PNQ-2027-000124', '8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042', 'PNQ-BANER', 'PLACED', 249.00,
     'Flat 12, Sai Residency, Baner, Pune 411045', '2027-10-29T13:30:00Z'),
    ('RR-BLR-2027-000456', '5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456', 'BLR-HSR', 'PLACED', 185.00,
     'House 7, 27th Main, HSR Layout, Bengaluru 560102', '2027-10-29T14:05:00Z'),
    ('RR-HYD-2027-000789', 'c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789', 'HYD-GACHI', 'PACKED', 115.00,
     'Flat 402, Lotus Towers, Gachibowli, Hyderabad 500032', '2027-10-29T14:20:00Z');
