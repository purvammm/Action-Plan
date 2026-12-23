package in.seatsaathi.booking;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** A stored booking, as {@code POST /api/bookings} and {@code GET /api/bookings/{id}} return it. */
public record Booking(
        String id,
        String status,
        String route,
        LocalDate date,
        String seat,
        String customer,
        int amountInr,
        String fare,
        String paymentStatus,
        String paymentRef,
        OffsetDateTime createdAt) {

    public static final String CONFIRMED = "CONFIRMED";

    static Booking confirmed(String id, SeatRequest seat, Payment payment, OffsetDateTime createdAt) {
        int amount = seat.route().fareInr();
        return new Booking(id, CONFIRMED, seat.route().code(), seat.date(), seat.seat(), seat.customer(), amount,
                Inr.format(amount), payment.status(), payment.reference(), createdAt);
    }
}
