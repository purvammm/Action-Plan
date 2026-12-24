// Wrong version w3 of RS13: A strict comparison in the tie (generated from the reference by tools/run-java.mjs)
import java.util.*;

class SeatMap {
    // Invariant: free holds exactly the seats in 1..n that are not booked, in sorted order, so the
    // closest free seats on either side of s are free.floor(s) and free.ceiling(s).
    private final TreeSet<Integer> free = new TreeSet<>();

    public SeatMap(int n) {
        for (int seat = 1; seat <= n; seat++) free.add(seat);
    }

    public boolean book(int s) {
        boolean booked = free.remove(s);           // false: s was already booked, nothing changes
        return booked;
    }

    public boolean cancel(int s) {
        boolean freed = free.add(s);               // false: s was already free, nothing changes
        return freed;
    }

    public int nearestFree(int s) {
        Integer below = free.floor(s);             // the closest free seat at or below s, or null
        Integer above = free.ceiling(s);           // the closest free seat at or above s, or null
        int seat = closer(s, below, above);
        return seat;
    }

    private static int closer(int s, Integer below, Integer above) {
        if (below == null) return above == null ? -1 : above;    // no free seat at all, or none below
        if (above == null) return below;
        return s - below < above - s ? below : above;            // a tie goes to the larger seat
    }
}
