// Wrong version w1 of P0729: Checking only the earlier neighbour (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MyCalendar {
    // Invariant: calendar maps the start of every accepted booking to its end, and the accepted
    // bookings [start, end) never overlap, so sorted by start they are also sorted by end.
    private final TreeMap<Integer, Integer> calendar = new TreeMap<>();

    public MyCalendar() {
    }

    public boolean book(int startTime, int endTime) {
        Map.Entry<Integer, Integer> before = calendar.floorEntry(startTime);    // latest start <= startTime
        Map.Entry<Integer, Integer> after = calendar.ceilingEntry(startTime);   // earliest start >= startTime
        boolean free = before == null || before.getValue() <= startTime;       // only the earlier booking is checked
        if (free) calendar.put(startTime, endTime);
        return free;
    }
}
