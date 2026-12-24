package railsaathi.booking;

import railsaathi.fares.TravelClass;

/**
 * One passenger's ticket. A Booking never changes: a new status means a new Booking with
 * the same PNR, which replaces the old one inside BookingService.
 *
 * from and to are stop numbers on the train (see Train). seat is the seat number in the
 * class's SeatMap and seatLabel its printed name, such as S1-07; a booking that is not
 * CONFIRMED has seat -1 and seatLabel "WL" (waiting) or "" (cancelled).
 */
public record Booking(String pnr, Passenger passenger, int trainNumber, TravelClass travelClass,
                      int from, int to, long farePaise, Status status, int seat, String seatLabel) {

    public Booking {
        if ((status == Status.CONFIRMED) != (seat >= 0)) {
            throw new IllegalArgumentException(pnr + ": only a confirmed booking has a seat");
        }
    }

    static Booking confirmed(String pnr, Passenger p, int trainNumber, TravelClass c, int from, int to, long fare,
                             int seat, String label) {
        return new Booking(pnr, p, trainNumber, c, from, to, fare, Status.CONFIRMED, seat, label);
    }

    static Booking waiting(String pnr, Passenger p, int trainNumber, TravelClass c, int from, int to, long fare) {
        return new Booking(pnr, p, trainNumber, c, from, to, fare, Status.WAITLISTED, -1, "WL");
    }

    Booking confirmedIn(int newSeat, String label) {
        return new Booking(pnr, passenger, trainNumber, travelClass, from, to, farePaise, Status.CONFIRMED, newSeat, label);
    }

    Booking cancelled() {
        return new Booking(pnr, passenger, trainNumber, travelClass, from, to, farePaise, Status.CANCELLED, -1, "");
    }
}
