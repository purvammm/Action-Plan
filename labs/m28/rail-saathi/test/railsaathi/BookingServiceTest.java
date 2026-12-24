package railsaathi;

import static railsaathi.Fixtures.COASTAL;
import static railsaathi.Fixtures.p;
import static railsaathi.Fixtures.sleeperService;
import static railsaathi.TestRunner.test;
import static railsaathi.fares.TravelClass.SLEEPER;

import java.util.List;

import railsaathi.TestRunner.TestCase;
import railsaathi.booking.Booking;
import railsaathi.booking.BookingService;
import railsaathi.booking.Status;

/** Stops of the Coastal Express: AMD 0, NAD 1, VDR 2, BRH 3, SUR 4, VLD 5, MUM 6 (see Fixtures). */
final class BookingServiceTest {

    private BookingServiceTest() { }

    static List<TestCase> tests() {
        return List.of(
            test("Booking: the first booking gets S1-01, the first PNR and its fare", () -> {
                BookingService s = sleeperService(1, 4);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "SUR", SLEEPER);
                Check.equal(Status.CONFIRMED, asha.status(), "Asha's status");
                Check.equal("S1-01", asha.seatLabel(), "Asha's seat");
                Check.equal("RS0000001", asha.pnr(), "Asha's PNR");
                Check.equal(230 * 45 + 2_000, asha.farePaise(), "230 km in sleeper, in paise");
            }),
            test("Booking: a seat is reused by a journey that starts where another ends", () -> {
                BookingService s = sleeperService(1, 2);
                s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "VDR", "MUM", SLEEPER);
                Check.equal("S1-01", bilal.seatLabel(), "Bilal boards at VDR, where Asha leaves S1-01");
            }),
            test("Booking: a full class puts the passenger on the waitlist", () -> {
                BookingService s = sleeperService(1, 1);
                s.book(COASTAL, p("Asha", 34), "AMD", "MUM", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "NAD", "VDR", SLEEPER);
                Check.equal(Status.WAITLISTED, bilal.status(), "Bilal's status");
                Check.equal("WL", bilal.seatLabel(), "Bilal's seat label");
                Check.equal(List.of(bilal.pnr()), s.waitlist(COASTAL, SLEEPER), "the waitlist");
            }),
            test("Booking: a cancelled seat can be booked again", () -> {
                BookingService s = sleeperService(1, 2);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER);
                s.cancel(asha.pnr());
                Booking deepa = s.book(COASTAL, p("Deepa", 29), "AMD", "VDR", SLEEPER);
                Check.equal("S1-01", deepa.seatLabel(), "Deepa gets the seat Asha gave up");
            }),
            test("Booking: cancelling a booking keeps the next passenger's seat", () -> {
                BookingService s = sleeperService(1, 2);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "VDR", "SUR", SLEEPER);
                Check.equal("S1-01", bilal.seatLabel(), "Bilal's seat");
                s.cancel(asha.pnr());
                Booking chitra = s.book(COASTAL, p("Chitra", 52), "VDR", "BRH", SLEEPER);
                Check.equal("S1-02", chitra.seatLabel(), "Chitra's seat (Bilal holds S1-01 from VDR)");
            }),
            test("Booking: cancelling promotes the first waiting passenger who fits", () -> {
                BookingService s = sleeperService(1, 1);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "MUM", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "AMD", "SUR", SLEEPER);
                Booking chitra = s.book(COASTAL, p("Chitra", 52), "NAD", "VDR", SLEEPER);
                s.cancel(asha.pnr());
                Check.equal(Status.CONFIRMED, s.status(bilal.pnr()).status(), "Bilal, first in the waitlist");
                Check.equal("S1-01", s.status(bilal.pnr()).seatLabel(), "Bilal's seat");
                Check.equal(Status.WAITLISTED, s.status(chitra.pnr()).status(), "Chitra overlaps Bilal");
                Check.equal(List.of(chitra.pnr()), s.waitlist(COASTAL, SLEEPER), "the waitlist");
            }),
            test("Booking: one freed seat can confirm several shorter journeys", () -> {
                BookingService s = sleeperService(1, 1);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "MUM", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "AMD", "VDR", SLEEPER);
                Booking chitra = s.book(COASTAL, p("Chitra", 52), "VDR", "MUM", SLEEPER);
                s.cancel(asha.pnr());
                Check.equal("S1-01", s.status(bilal.pnr()).seatLabel(), "Bilal's seat");
                Check.equal("S1-01", s.status(chitra.pnr()).seatLabel(), "Chitra's seat");
                Check.equal(List.of(), s.waitlist(COASTAL, SLEEPER), "the waitlist");
            }),
            test("Booking: a waiting passenger who cancels leaves the waitlist", () -> {
                BookingService s = sleeperService(1, 1);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "MUM", SLEEPER);
                Booking bilal = s.book(COASTAL, p("Bilal", 41), "AMD", "VDR", SLEEPER);
                Booking chitra = s.book(COASTAL, p("Chitra", 52), "AMD", "VDR", SLEEPER);
                s.cancel(bilal.pnr());
                Check.equal(List.of(chitra.pnr()), s.waitlist(COASTAL, SLEEPER), "the waitlist after Bilal cancels");
                s.cancel(asha.pnr());
                Check.equal(Status.CONFIRMED, s.status(chitra.pnr()).status(), "Chitra");
                Check.equal(Status.CANCELLED, s.status(bilal.pnr()).status(), "Bilal");
            }),
            test("Booking: status shows a cancellation", () -> {
                BookingService s = sleeperService(1, 2);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER);
                Booking returned = s.cancel(asha.pnr());
                Check.equal(Status.CANCELLED, returned.status(), "what cancel returns");
                Check.equal(Status.CANCELLED, s.status(asha.pnr()).status(), "what status says afterwards");
                Check.equal("", s.status(asha.pnr()).seatLabel(), "a cancelled booking has no seat");
            }),
            test("Booking: a booking can be cancelled only once", () -> {
                BookingService s = sleeperService(1, 2);
                Booking asha = s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER);
                s.cancel(asha.pnr());
                Check.throwsA(IllegalStateException.class, () -> s.cancel(asha.pnr()), "a second cancel");
            }),
            test("Booking: unknown PNRs, trains and stations are refused", () -> {
                BookingService s = sleeperService(1, 2);
                Check.throwsA(IllegalArgumentException.class, () -> s.status("RS9999999"), "unknown PNR");
                Check.throwsA(IllegalArgumentException.class, () -> s.book(12345, p("Asha", 34), "AMD", "VDR", SLEEPER), "unknown train");
                Check.throwsA(IllegalArgumentException.class, () -> s.book(COASTAL, p("Asha", 34), "AMD", "PUNE", SLEEPER), "unknown station");
                Check.throwsA(IllegalArgumentException.class, () -> s.book(COASTAL, p("Asha", 34), "SUR", "VDR", SLEEPER), "backwards");
            }),
            test("Booking: a rejected request uses no PNR", () -> {
                BookingService s = sleeperService(1, 2);
                Check.throwsA(IllegalArgumentException.class, () -> s.book(COASTAL, p("Ishaan", 4), "AMD", "VDR", SLEEPER), "aged 4");
                Check.equal("RS0000001", s.book(COASTAL, p("Asha", 34), "AMD", "VDR", SLEEPER).pnr(), "the next PNR");
            }),
            test("Booking: the chart lists confirmed passengers by seat, then by boarding stop", () -> {
                BookingService s = sleeperService(1, 2);
                s.book(COASTAL, p("Asha", 34), "VDR", "MUM", SLEEPER);
                s.book(COASTAL, p("Bilal", 41), "NAD", "SUR", SLEEPER);
                s.book(COASTAL, p("Chitra", 52), "AMD", "VDR", SLEEPER);
                s.book(COASTAL, p("Deepa", 29), "AMD", "MUM", SLEEPER);
                List<String> names = s.chart(COASTAL, SLEEPER).stream().map(b -> b.passenger().name()).toList();
                Check.equal(List.of("Chitra", "Asha", "Bilal"), names, "the chart (Deepa is waiting)");
            })
        );
    }
}
