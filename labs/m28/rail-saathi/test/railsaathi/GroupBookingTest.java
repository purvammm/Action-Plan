package railsaathi;

import static railsaathi.Fixtures.COASTAL;
import static railsaathi.Fixtures.p;
import static railsaathi.Fixtures.sleeperService;
import static railsaathi.TestRunner.test;
import static railsaathi.fares.TravelClass.SLEEPER;

import java.util.ArrayList;
import java.util.List;

import railsaathi.TestRunner.TestCase;
import railsaathi.booking.Booking;
import railsaathi.booking.BookingService;
import railsaathi.booking.Passenger;
import railsaathi.booking.Status;

/** Acceptance tests for BookingService.bookGroup (task 2). Stops: AMD 0, NAD 1, VDR 2, BRH 3, SUR 4, VLD 5, MUM 6. */
final class GroupBookingTest {

    private GroupBookingTest() { }

    static List<TestCase> tests() {
        return List.of(
            test("GroupBooking: a group gets the lowest free seats, in order, with consecutive PNRs", () -> {
                BookingService s = sleeperService(1, 4);
                s.book(COASTAL, p("Ira", 30), "AMD", "SUR", SLEEPER);
                List<Booking> g = s.bookGroup(COASTAL, List.of(p("Kabir", 40), p("Leela", 38), p("Manav", 9)), "AMD", "VDR", SLEEPER);
                Check.equal(List.of("Kabir", "Leela", "Manav"), names(g), "the members, in the order given");
                Check.equal(List.of("S1-02", "S1-03", "S1-04"), labels(g), "their seats");
                Check.equal(List.of("RS0000002", "RS0000003", "RS0000004"), pnrs(g), "their PNRs");
                for (Booking b : g) Check.equal(Status.CONFIRMED, b.status(), b.passenger().name() + "'s status");
            }),
            test("GroupBooking: a group that cannot be seated together books nobody", () -> {
                BookingService s = sleeperService(1, 4);
                s.book(COASTAL, p("Ira", 30), "AMD", "MUM", SLEEPER);
                s.book(COASTAL, p("Jai", 33), "AMD", "MUM", SLEEPER);
                List<Booking> g = s.bookGroup(COASTAL, List.of(p("Kabir", 40), p("Leela", 38), p("Manav", 9)), "AMD", "VDR", SLEEPER);
                Check.equal(List.of(), g, "what bookGroup returns when only 2 seats are free");
                Check.equal(List.of(), s.waitlist(COASTAL, SLEEPER), "the waitlist");
                Booking om = s.book(COASTAL, p("Om", 30), "AMD", "VDR", SLEEPER);
                Check.equal("S1-03", om.seatLabel(), "the next passenger's seat (the group held none)");
                Check.equal("RS0000003", om.pnr(), "the next PNR (the group used none)");
            }),
            test("GroupBooking: a seat sold later in the journey is not free for the group", () -> {
                BookingService s = sleeperService(1, 2);
                s.book(COASTAL, p("Ira", 30), "VDR", "SUR", SLEEPER);
                Check.equal(List.of(), s.bookGroup(COASTAL, List.of(p("Kabir", 40), p("Leela", 38)), "AMD", "SUR", SLEEPER),
                        "AMD to SUR: S1-01 is sold from VDR, so only S1-02 is free");
                List<Booking> g = s.bookGroup(COASTAL, List.of(p("Kabir", 40), p("Leela", 38)), "AMD", "VDR", SLEEPER);
                Check.equal(List.of("S1-01", "S1-02"), labels(g), "AMD to VDR: both seats are free");
            }),
            test("GroupBooking: a group has 1 to 6 passengers", () -> {
                BookingService s = sleeperService(1, 8);
                Check.throwsA(IllegalArgumentException.class,
                        () -> s.bookGroup(COASTAL, List.of(), "AMD", "VDR", SLEEPER), "an empty group");
                Check.throwsA(IllegalArgumentException.class,
                        () -> s.bookGroup(COASTAL, people(7), "AMD", "VDR", SLEEPER), "a group of 7");
                List<Booking> six = s.bookGroup(COASTAL, people(6), "AMD", "VDR", SLEEPER);
                Check.equal(6, six.size(), "a group of 6 is booked");
                Check.equal("RS0000001", six.getFirst().pnr(), "the first PNR (the refused groups used none)");
                Check.equal(List.of("S1-07"), labels(s.bookGroup(COASTAL, people(1), "AMD", "VDR", SLEEPER)), "a group of 1");
            }),
            test("GroupBooking: a member the fare rules refuse means nobody is booked", () -> {
                BookingService s = sleeperService(1, 4);
                Check.throwsA(IllegalArgumentException.class,
                        () -> s.bookGroup(COASTAL, List.of(p("Nisha", 35), p("Ishaan", 4), p("Om", 30)), "AMD", "VDR", SLEEPER),
                        "a group with a 4-year-old");
                Booking ira = s.book(COASTAL, p("Ira", 30), "AMD", "VDR", SLEEPER);
                Check.equal("S1-01", ira.seatLabel(), "the next passenger's seat");
                Check.equal("RS0000001", ira.pnr(), "the next PNR");
            }),
            test("GroupBooking: each member pays the fare for their own age", () -> {
                BookingService s = sleeperService(1, 4);
                List<Booking> g = s.bookGroup(COASTAL, List.of(p("Nisha", 65), p("Om", 30), p("Pari", 8)), "AMD", "VDR", SLEEPER);
                List<Long> fares = g.stream().map(Booking::farePaise).toList();
                Check.equal(List.of(4_700L, 6_500L, 4_250L), fares, "100 km in sleeper: aged 65, 30 and 8");
            })
        );
    }

    private static List<Passenger> people(int n) {
        List<Passenger> list = new ArrayList<>();
        for (int i = 1; i <= n; i++) list.add(p("Traveller " + i, 20 + i));
        return list;
    }

    private static List<String> names(List<Booking> g) {
        return g.stream().map(b -> b.passenger().name()).toList();
    }

    private static List<String> labels(List<Booking> g) {
        return g.stream().map(Booking::seatLabel).toList();
    }

    private static List<String> pnrs(List<Booking> g) {
        return g.stream().map(Booking::pnr).toList();
    }
}
