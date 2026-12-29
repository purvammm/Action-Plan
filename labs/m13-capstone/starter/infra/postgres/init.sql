-- A database per service (the C4 diagram's PostgreSQL container). Runs once, on an empty volume.
create database catalogue;
create database inventory;
create database orders;
create database payments;
create database notifications;
