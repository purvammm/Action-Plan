-- One PostgreSQL instance, one database per service (lesson 11.1). Runs once, on an empty data volume.
CREATE DATABASE orders OWNER rasoi;
CREATE DATABASE inventory OWNER rasoi;
CREATE DATABASE payments OWNER rasoi;
