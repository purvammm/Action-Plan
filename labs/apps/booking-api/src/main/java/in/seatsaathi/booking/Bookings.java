package in.seatsaathi.booking;

import java.time.LocalDate;
import java.util.Optional;

/** The bookings table in PostgreSQL ({@link JdbcBookings}). */
interface Bookings {

    /** The next number for a booking ID, from {@code booking_number_seq}. */
    long nextNumber();

    boolean isBooked(Route route, LocalDate date, String seat);

    /** Throws {@code DuplicateKeyException} if the seat was booked in the meantime. */
    void insert(Booking booking);

    Optional<Booking> find(String id);
}
