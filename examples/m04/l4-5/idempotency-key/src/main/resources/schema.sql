DROP TABLE IF EXISTS idempotency_key, payment, paysetu_charge;
-- One row per (client, key). The primary key decides which request does the work.
CREATE TABLE idempotency_key (
  client_id       text        NOT NULL,
  key             text        NOT NULL,
  request_hash    text        NOT NULL,
  status          text        NOT NULL CHECK (status IN ('IN_PROGRESS', 'COMPLETED')),
  response_status int,
  response_body   text,
  created_at      timestamptz NOT NULL DEFAULT now(),   -- purge rows older than 24 hours
  PRIMARY KEY (client_id, key)
);
CREATE TABLE payment (
  id           text PRIMARY KEY,
  order_number text          NOT NULL,
  amount       numeric(12,2) NOT NULL,
  status       text          NOT NULL
);
-- Stands in for PaySetu's side: every row is real money moved.
CREATE TABLE paysetu_charge (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number text          NOT NULL,
  amount       numeric(12,2) NOT NULL
);
