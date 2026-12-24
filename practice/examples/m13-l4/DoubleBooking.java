import java.util.*;

// Lesson 13.4 · The track inspection car has two seats for crews, so at most two bookings may
// overlap at any moment; a booking [start, end) that would make three is refused. A TreeMap from
// time to the change in the number of bookings (+1 at a start, -1 at an end) is a sweep line that
// stays sorted between calls.
public class DoubleBooking {
    private final TreeMap<Integer, Integer> change = new TreeMap<>();
    private final int limit;

    DoubleBooking(int limit) {
        this.limit = limit;
    }

    // O(n) per call: put the two events in, sweep the map in time order, take them out on failure.
    boolean book(int start, int end) {
        change.merge(start, 1, Integer::sum);
        change.merge(end, -1, Integer::sum);
        int active = 0;
        // Invariant: after the entries up to time t, active is the number of bookings open at t.
        for (int delta : change.values()) {
            active += delta;
            if (active > limit) {
                undo(start, 1);
                undo(end, -1);
                return false;
            }
        }
        return true;
    }

    private void undo(int time, int delta) {
        if (change.merge(time, -delta, Integer::sum) == 0) change.remove(time);   // keep the map small
    }

    public static void main(String[] args) {
        DoubleBooking car = new DoubleBooking(2);
        int[][] requests = {{10, 20}, {50, 60}, {10, 40}, {5, 15}, {5, 10}, {25, 55}, {30, 52}};
        for (int[] r : requests) System.out.println("book [" + r[0] + ", " + r[1] + "): " + car.book(r[0], r[1]));
        System.out.println("changes: " + car.change);
    }
}
