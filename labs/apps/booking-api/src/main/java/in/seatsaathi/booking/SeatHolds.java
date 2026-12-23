package in.seatsaathi.booking;

import java.time.Duration;

/** Seat holds and the read model that seat-search uses, in Valkey ({@link ValkeySeatHolds}). */
interface SeatHolds {

    /** Takes the hold with {@code SET NX EX}; false if someone else holds the seat. */
    boolean hold(SeatRequest seat, String token, Duration ttl);

    /** Seconds until someone else's hold expires, or 0. */
    long secondsLeft(SeatRequest seat);

    /** Drops the hold, but only if it is still ours. */
    void release(SeatRequest seat, String token);

    /** After a booking is stored: mark the seat booked, drop seat-search's cache, queue the PDF. */
    void booked(Booking booking, TicketJob ticket);
}
