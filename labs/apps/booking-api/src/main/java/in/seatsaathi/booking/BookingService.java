package in.seatsaathi.booking;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;

import in.seatsaathi.booking.Payments.Payment;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

/**
 * Books one seat:
 * <ol>
 *   <li>hold the seat in Valkey for 300 s ({@code SET NX EX}), so two customers cannot book it at once;</li>
 *   <li>check PostgreSQL that nobody booked it earlier;</li>
 *   <li>take the payment, if payment-adapter is configured;</li>
 *   <li>store the booking; the unique constraint catches anything the hold missed;</li>
 *   <li>mark the seat booked for seat-search, queue the ticket PDF and notify the customer.</li>
 * </ol>
 * If any step before the insert fails, the hold is released. After the insert the booking stands,
 * and the hold simply expires.
 */
public class BookingService {

    private static final Logger log = LoggerFactory.getLogger(BookingService.class);
    private static final Pattern BOOKING_ID = Pattern.compile("SS-[A-Z]{3}-\\d{4}-\\d{6,}");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final Bookings bookings;
    private final SeatHolds holds;
    private final Payments payments;
    private final Notifications notifications;
    private final Duration holdTtl;
    private final Clock clock;
    private final MeterRegistry meters;

    public BookingService(Bookings bookings, SeatHolds holds, Payments payments, Notifications notifications,
            Duration holdTtl, Clock clock, MeterRegistry meters) {
        this.bookings = bookings;
        this.holds = holds;
        this.payments = payments;
        this.notifications = notifications;
        this.holdTtl = holdTtl;
        this.clock = clock;
        this.meters = meters;
    }

    public Booking book(BookingRequest request) {
        SeatRequest seat = SeatRequest.from(request);
        String token = seat.customer() + "#" + HexFormat.of().formatHex(RANDOM.generateSeed(3));
        try {
            Booking booking = bookHeldSeat(seat, token);
            count("created");
            return booking;
        } catch (BookingProblem problem) {
            count(problem.code());
            throw problem;
        }
    }

    public Optional<Booking> find(String id) {
        if (id == null || !BOOKING_ID.matcher(id).matches()) {
            return Optional.empty();
        }
        return bookings.find(id);
    }

    private Booking bookHeldSeat(SeatRequest seat, String token) {
        takeHold(seat, token);
        boolean stored = false;
        try {
            if (bookings.isBooked(seat.route(), seat.date(), seat.seat())) {
                throw new BookingProblem(HttpStatus.CONFLICT, "seat_taken",
                        "Seat " + seat.describe() + " is already booked. Choose another seat.");
            }
            String id = BookingIds.format(seat.route(), seat.date(), bookings.nextNumber());
            Payment payment = payments.charge(id, seat.route().fareInr(), seat.customer());
            Booking booking = Booking.confirmed(id, seat, payment, OffsetDateTime.now(clock));
            try {
                bookings.insert(booking);
            } catch (DuplicateKeyException e) {
                if (payment.reference() != null) {
                    log.error("Seat {} was booked twice despite the hold; refund payment {} for {}",
                            seat.describe(), payment.reference(), id);
                }
                throw new BookingProblem(HttpStatus.CONFLICT, "seat_taken",
                        "Seat " + seat.describe() + " was booked a moment ago. Choose another seat.");
            }
            stored = true;
            afterBooking(booking, seat.route());
            return booking;
        } finally {
            if (!stored) {
                releaseHold(seat, token);
            }
        }
    }

    private void takeHold(SeatRequest seat, String token) {
        boolean held;
        try {
            held = holds.hold(seat, token, holdTtl);
        } catch (DataAccessException e) {
            throw new BookingProblem(HttpStatus.SERVICE_UNAVAILABLE, "holds_unavailable",
                    "Seat holds are unavailable (Valkey: " + e.getMostSpecificCause().getMessage() + "). Try again shortly.");
        }
        if (!held) {
            long seconds = secondsLeft(seat);
            throw new BookingProblem(HttpStatus.CONFLICT, "seat_held", "Seat " + seat.describe()
                    + " is held for another customer" + (seconds > 0 ? " for " + seconds + " more seconds" : "")
                    + ". Choose another seat.");
        }
    }

    private long secondsLeft(SeatRequest seat) {
        try {
            return holds.secondsLeft(seat);
        } catch (DataAccessException e) {
            return 0;
        }
    }

    private void releaseHold(SeatRequest seat, String token) {
        try {
            holds.release(seat, token);
        } catch (DataAccessException e) {
            log.warn("Could not release the hold on {}; it expires by itself in {} s", seat.describe(),
                    holdTtl.toSeconds());
        }
    }

    /** The booking is stored; nothing here may fail it any more. */
    private void afterBooking(Booking booking, Route route) {
        try {
            holds.booked(booking, TicketJob.of(booking, route));
        } catch (DataAccessException e) {
            log.warn("Booking {} is stored, but Valkey did not take the seat map update or the ticket job: {}",
                    booking.id(), e.getMostSpecificCause().getMessage());
        }
        notifications.bookingConfirmed(booking);
        log.info("Booked {} for {}: {} on {} seat {}, {}", booking.id(), booking.customer(), booking.route(),
                booking.date(), booking.seat(), booking.fare());
    }

    private void count(String outcome) {
        Counter.builder("ss.bookings")
                .description("Booking attempts by outcome")
                .tag("outcome", outcome)
                .register(meters)
                .increment();
    }
}
