-- One PostgreSQL instance, one database per service (database-per-service,
-- lesson 11.1). Runs once, when the container's data volume is empty.
CREATE DATABASE catalogue OWNER rasoi;
CREATE DATABASE inventory OWNER rasoi;
CREATE DATABASE orders OWNER rasoi;
CREATE DATABASE payments OWNER rasoi;
