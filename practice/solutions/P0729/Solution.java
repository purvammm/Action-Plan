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
        boolean free = (before == null || before.getValue() <= startTime)       // it ends by our start
                && (after == null || after.getKey() >= endTime);                // it starts at or after our end
        if (free) calendar.put(startTime, endTime);
        Trace.row("call", "book(" + startTime + ", " + endTime + ")", "floor entry", before == null ? "none" : "[" + before.getKey() + ", " + before.getValue() + ")", "ceiling entry", after == null ? "none" : "[" + after.getKey() + ", " + after.getValue() + ")", "returns", free, "calendar", calendar.entrySet().stream().map(e -> "[" + e.getKey() + ", " + e.getValue() + ")").collect(java.util.stream.Collectors.joining(" "))); // @trace
        return free;
    }
}
