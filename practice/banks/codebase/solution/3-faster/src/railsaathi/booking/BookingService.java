package railsaathi.booking;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import railsaathi.fares.FareCalculator;
import railsaathi.fares.TravelClass;
import railsaathi.network.Train;
import railsaathi.seats.SeatMap;

/**
 * Books, cancels and looks up tickets on the trains it runs.
 *
 * The rules:
 * - A booking gets the lowest-numbered seat of its class that is free for the whole
 *   journey. If there is none, it joins the end of that class's waitlist.
 * - When a confirmed booking is cancelled, its seat is freed and the class's waitlist is
 *   scanned in order: every waiting passenger whose whole journey now fits in that seat
 *   is confirmed in it, so one freed seat can serve several shorter journeys.
 * - PNRs are issued in order: RS0000001, RS0000002, ... A rejected request uses no PNR.
 * - Every booking ever made stays in "bookings", in PNR order. A change of status
 *   replaces the record at the same position; nothing is ever removed.
 */
public final class BookingService {

    /** One train with a seat map and a waitlist for each class it carries. */
    private record Run(Train train, Map<TravelClass, SeatMap> seats, Map<TravelClass, Waitlist> waitlists) { }

    private final FareCalculator fares;
    private final Map<Integer, Run> runs = new HashMap<>();
    private final List<Booking> bookings = new ArrayList<>();
    private final Map<String, Integer> positionOf = new HashMap<>();   // PNR -> its index in bookings
    private int nextPnr = 1;

    public BookingService(FareCalculator fares) {
        this.fares = fares;
    }

    /** Adds the coaches of one class to a train. Call it once for each class the train carries. */
    public void addCoaches(Train train, TravelClass travelClass, int coaches, int berthsPerCoach) {
        Run run = runs.computeIfAbsent(train.number(),
                n -> new Run(train, new EnumMap<>(TravelClass.class), new EnumMap<>(TravelClass.class)));
        if (!run.train().equals(train)) {
            throw new IllegalArgumentException("train " + train.number() + " is already running on another route");
        }
        if (run.seats().containsKey(travelClass)) {
            throw new IllegalStateException("train " + train.number() + " already has " + travelClass.code() + " coaches");
        }
        run.seats().put(travelClass, new SeatMap(travelClass.coachPrefix(), coaches, berthsPerCoach, train.segments()));
        run.waitlists().put(travelClass, new Waitlist());
    }

    /** A checked request: the train, the stop numbers and the seat map of the class. */
    private record Journey(Run run, int from, int to, SeatMap seats) { }

    /** The checks every booking request needs, done before anything changes. */
    private Journey journey(int trainNumber, String fromCode, String toCode, TravelClass travelClass) {
        Run run = run(trainNumber);
        int from = stop(run, fromCode), to = stop(run, toCode);
        if (from >= to) throw new IllegalArgumentException("a journey goes forward along the route: " + fromCode + " to " + toCode);
        return new Journey(run, from, to, seats(run, travelClass));
    }

    /** Books one passenger from one station to a later one. */
    public Booking book(int trainNumber, Passenger passenger, String fromCode, String toCode, TravelClass travelClass) {
        Journey j = journey(trainNumber, fromCode, toCode, travelClass);
        Run run = j.run();
        int from = j.from(), to = j.to();
        SeatMap seats = j.seats();
        long fare = fares.fare(travelClass, run.train().distanceKm(from, to), passenger.age());
        String pnr = newPnr();
        int seat = seats.firstFree(from, to);
        Booking b;
        if (seat >= 0) {
            seats.reserve(seat, from, to);
            b = Booking.confirmed(pnr, passenger, trainNumber, travelClass, from, to, fare, seat, seats.label(seat));
        } else {
            run.waitlists().get(travelClass).add(pnr);
            b = Booking.waiting(pnr, passenger, trainNumber, travelClass, from, to, fare);
        }
        add(b);
        return b;
    }

    /**
     * Books a group of 1 to 6 passengers on the same journey, all or nothing.
     *
     * If the class has at least as many seats free for the whole journey as there are
     * passengers, every member is CONFIRMED, each in a different seat: the lowest-numbered
     * free seats, given to the members in the order of the list, with consecutive PNRs.
     * Otherwise nothing is booked: no seat, no waitlist place and no PNR is used, and the
     * method returns an empty list. An invalid request (a group of 0 or more than 6, an
     * unknown station, a journey that does not go forward, or a member the fare rules
     * refuse) throws IllegalArgumentException and also books nobody.
     *
     * @return the members' bookings in the order of the list, or an empty list
     */
    public List<Booking> bookGroup(int trainNumber, List<Passenger> group, String fromCode, String toCode,
                                   TravelClass travelClass) {
        if (group.isEmpty() || group.size() > 6) {
            throw new IllegalArgumentException("a group has 1 to 6 passengers, not " + group.size());
        }
        Journey j = journey(trainNumber, fromCode, toCode, travelClass);
        SeatMap seats = j.seats();
        // 1. Everything that can fail, before anything changes: each member's fare (the fare
        //    rules refuse a child under 5), then the lowest free seats, found without selling any.
        int km = j.run().train().distanceKm(j.from(), j.to());
        long[] fare = new long[group.size()];
        for (int k = 0; k < group.size(); k++) fare[k] = fares.fare(travelClass, km, group.get(k).age());
        int[] seat = new int[group.size()];
        int found = 0;
        for (int s = 0; s < seats.seats() && found < seat.length; s++) {
            if (seats.isFree(s, j.from(), j.to())) seat[found++] = s;
        }
        if (found < seat.length) return List.of();            // all or nothing: nobody is booked
        // 2. Nothing can fail now: sell the seats and issue the PNRs in the order of the group.
        List<Booking> booked = new ArrayList<>();
        for (int k = 0; k < group.size(); k++) {
            seats.reserve(seat[k], j.from(), j.to());
            Booking b = Booking.confirmed(newPnr(), group.get(k), trainNumber, travelClass, j.from(), j.to(),
                    fare[k], seat[k], seats.label(seat[k]));
            add(b);
            booked.add(b);
        }
        return List.copyOf(booked);
    }

    /** The booking as it stands now. Throws IllegalArgumentException for an unknown PNR. */
    public Booking status(String pnr) {
        return bookings.get(indexOf(pnr));
    }

    /** Cancels a booking and returns its cancelled record. A booking can be cancelled once. */
    public Booking cancel(String pnr) {
        int i = indexOf(pnr);
        Booking b = bookings.get(i);
        Run run = run(b.trainNumber());
        switch (b.status()) {
            case CANCELLED -> throw new IllegalStateException(pnr + " is already cancelled");
            case WAITLISTED -> run.waitlists().get(b.travelClass()).remove(pnr);
            case CONFIRMED -> run.seats().get(b.travelClass()).release(b.seat(), b.from(), b.to());
        }
        Booking cancelled = b.cancelled();
        bookings.set(i, cancelled);
        if (b.status() == Status.CONFIRMED) promoteInto(run, b.travelClass(), b.seat());
        return cancelled;
    }

    /** The confirmed bookings of one class on one train, by seat and then by boarding stop. */
    public List<Booking> chart(int trainNumber, TravelClass travelClass) {
        seats(run(trainNumber), travelClass);
        List<Booking> chart = new ArrayList<>();
        for (Booking b : bookings) {
            if (b.trainNumber() == trainNumber && b.travelClass() == travelClass && b.status() == Status.CONFIRMED) {
                chart.add(b);
            }
        }
        chart.sort(Comparator.comparingInt(Booking::seat).thenComparingInt(Booking::from));
        return chart;
    }

    /** The PNRs waiting for a seat of one class on one train, first come first. */
    public List<String> waitlist(int trainNumber, TravelClass travelClass) {
        Run run = run(trainNumber);
        seats(run, travelClass);
        return run.waitlists().get(travelClass).inOrder();
    }

    /** Confirms, in waitlist order, every waiting booking whose journey now fits in the seat. */
    private void promoteInto(Run run, TravelClass travelClass, int seat) {
        SeatMap seats = run.seats().get(travelClass);
        Waitlist waiting = run.waitlists().get(travelClass);
        for (String pnr : waiting.inOrder()) {
            int i = indexOf(pnr);
            Booking w = bookings.get(i);
            if (seats.isFree(seat, w.from(), w.to())) {
                seats.reserve(seat, w.from(), w.to());
                bookings.set(i, w.confirmedIn(seat, seats.label(seat)));
                waiting.remove(pnr);
            }
        }
    }

    /**
     * The only way a new booking enters "bookings". Bookings are never removed and a change
     * of status replaces a record at the same index, so the index stored here stays right.
     */
    private void add(Booking b) {
        positionOf.put(b.pnr(), bookings.size());
        bookings.add(b);
    }

    /** Where the booking with this PNR is in "bookings": one HashMap lookup, O(1) expected. */
    private int indexOf(String pnr) {
        Integer i = positionOf.get(pnr);
        if (i == null) throw new IllegalArgumentException("unknown PNR " + pnr);
        return i;
    }

    private String newPnr() {
        return String.format("RS%07d", nextPnr++);
    }

    private Run run(int trainNumber) {
        Run run = runs.get(trainNumber);
        if (run == null) throw new IllegalArgumentException("no train " + trainNumber);
        return run;
    }

    private static int stop(Run run, String stationCode) {
        int i = run.train().indexOf(stationCode);
        if (i < 0) throw new IllegalArgumentException("train " + run.train().number() + " does not call at " + stationCode);
        return i;
    }

    private static SeatMap seats(Run run, TravelClass travelClass) {
        SeatMap seats = run.seats().get(travelClass);
        if (seats == null) {
            throw new IllegalArgumentException("train " + run.train().number() + " has no " + travelClass.code() + " coaches");
        }
        return seats;
    }
}
