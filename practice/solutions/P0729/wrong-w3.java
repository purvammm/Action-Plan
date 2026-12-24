// Wrong version w3 of P0729: lowerEntry and higherEntry instead of floor and ceiling (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MyCalendar {
    // Invariant: calendar maps the start of every accepted booking to its end, and the accepted
    // bookings [start, end) never overlap, so sorted by start they are also sorted by end.
    private final TreeMap<Integer, Integer> calendar = new TreeMap<>();

    public MyCalendar() {
    }

    public boolean book(int startTime, int endTime) {
        Map.Entry<Integer, Integer> before = calendar.lowerEntry(startTime);    // latest start < startTime
        Map.Entry<Integer, Integer> after = calendar.higherEntry(startTime);    // earliest start > startTime
        boolean free = (before == null || before.getValue() <= startTime)       // it ends by our start
                && (after == null || after.getKey() >= endTime);                // it starts at or after our end
        if (free) calendar.put(startTime, endTime);
        return free;
    }
}
