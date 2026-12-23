package in.seatsaathi.booking;

import java.time.LocalDate;

/** Booking IDs: SS-BLR-2027-000481 = SeatSaathi, operator city, travel year, six-digit number. */
final class BookingIds {

    private BookingIds() {
    }

    static String format(Route route, LocalDate date, long number) {
        return "SS-%s-%d-%06d".formatted(route.operatorCity(), date.getYear(), number);
    }
}
