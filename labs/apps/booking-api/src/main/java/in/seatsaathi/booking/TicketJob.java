package in.seatsaathi.booking;

import java.time.LocalDate;

/**
 * One entry in the Valkey list {@code tickets:pending}, as JSON. ticket-pdf-worker pops it and
 * writes {@code /data/tickets/<bookingId>.pdf}.
 */
record TicketJob(String bookingId, String route, String from, String to, LocalDate date, String departs,
        String seat, String customer, int amountInr, String fare) {

    static TicketJob of(Booking booking, Route route) {
        return new TicketJob(booking.id(), route.code(), route.from(), route.to(), booking.date(), route.departs(),
                booking.seat(), booking.customer(), booking.amountInr(), booking.fare());
    }
}
