package railsaathi.seats;

import java.util.BitSet;

/**
 * Which seats of one class on one train are sold on which segments.
 *
 * A journey from stop "from" to a later stop "to" uses the segments from, from + 1, ...,
 * to - 1 (see Train). The passenger leaves the seat at stop "to", so somebody who boards
 * at "to" can have the same seat. Seats are numbered 0, 1, 2, ... inside the
 * program; label(seat) gives the name printed on the ticket.
 */
public final class SeatMap {

    private final String coachPrefix;
    private final int berthsPerCoach;
    private final int segments;
    private final BitSet[] sold;     // sold[seat].get(s) is true when segment s of that seat is sold

    public SeatMap(String coachPrefix, int coaches, int berthsPerCoach, int segments) {
        if (coaches < 1 || berthsPerCoach < 1) throw new IllegalArgumentException("a seat map needs at least one seat");
        if (segments < 1) throw new IllegalArgumentException("a route has at least one segment");
        this.coachPrefix = coachPrefix;
        this.berthsPerCoach = berthsPerCoach;
        this.segments = segments;
        this.sold = new BitSet[coaches * berthsPerCoach];
        for (int seat = 0; seat < sold.length; seat++) sold[seat] = new BitSet(segments);
    }

    public int seats() {
        return sold.length;
    }

    /** True when the seat is unsold on every segment of the journey. */
    public boolean isFree(int seat, int from, int to) {
        check(seat, from, to);
        int next = sold[seat].nextSetBit(from);
        return next == -1 || next >= to;
    }

    /** The lowest-numbered seat that is free for the whole journey, or -1 if there is none. */
    public int firstFree(int from, int to) {
        for (int seat = 0; seat < sold.length; seat++) {
            if (isFree(seat, from, to)) return seat;
        }
        return -1;
    }

    /** Sells the journey's segments of the seat. */
    public void reserve(int seat, int from, int to) {
        if (!isFree(seat, from, to)) {
            throw new IllegalStateException(label(seat) + " is not free from stop " + from + " to stop " + to);
        }
        sold[seat].set(from, to);
    }

    /** Frees the journey's segments of the seat again, after a cancellation. */
    public void release(int seat, int from, int to) {
        check(seat, from, to);
        sold[seat].clear(from, to);      // BitSet ranges exclude toIndex, exactly like set(from, to) in reserve
    }

    /** The name on the ticket: the coach (prefix and number) and the berth, for example S1-07. */
    public String label(int seat) {
        int coach = seat / berthsPerCoach + 1;
        int berth = seat % berthsPerCoach + 1;
        return coachPrefix + coach + "-" + (berth < 10 ? "0" : "") + berth;
    }

    private void check(int seat, int from, int to) {
        if (seat < 0 || seat >= sold.length) throw new IllegalArgumentException("there is no seat " + seat);
        if (from < 0 || to > segments || from >= to) {
            throw new IllegalArgumentException("not a journey: stop " + from + " to stop " + to);
        }
    }
}
