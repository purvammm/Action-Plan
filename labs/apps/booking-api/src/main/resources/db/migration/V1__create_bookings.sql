-- booking-api schema, applied by Flyway at start-up (spring-boot-starter-flyway).
-- Never edit a migration that has run anywhere; add V2__... instead.

-- The six-digit part of a booking ID such as SS-BLR-2027-000481.
CREATE SEQUENCE booking_number_seq START WITH 1;

CREATE TABLE bookings (
    id             varchar(24)  PRIMARY KEY,
    route          varchar(7)   NOT NULL,
    travel_date    date         NOT NULL,
    seat           varchar(3)   NOT NULL,
    customer       varchar(60)  NOT NULL,
    amount_inr     integer      NOT NULL CHECK (amount_inr > 0),
    status         varchar(20)  NOT NULL,
    payment_status varchar(20)  NOT NULL,
    payment_ref    varchar(40),
    created_at     timestamptz  NOT NULL DEFAULT now(),
    -- The last line of defence against double booking; the Valkey hold is the first.
    CONSTRAINT bookings_one_per_seat UNIQUE (route, travel_date, seat)
);

-- nightly-settlement reads one IST day of bookings at a time.
CREATE INDEX bookings_created_at_idx ON bookings (created_at);
