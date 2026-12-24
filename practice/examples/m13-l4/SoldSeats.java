import java.util.*;

// Lesson 13.4 · Seats on coach B2 are sold one at a time, in any order, and the coach chart shows
// the sold seats as ranges. A TreeMap from the first seat of each range to its last seat keeps the
// ranges disjoint and sorted, and each sale only looks at its two neighbours.
public class SoldSeats {
    // Invariant: ranges maps start -> end of disjoint closed ranges [start, end], and no two ranges
    // touch (end + 1 < next start), so the chart never shows [1, 3] [4, 5] instead of [1, 5].
    static void sell(TreeMap<Integer, Integer> ranges, int seat) {
        Integer lo = ranges.floorKey(seat);                      // the range starting at or before seat
        if (lo != null && ranges.get(lo) >= seat) return;        // already sold: inside that range
        int start = seat, end = seat;
        if (lo != null && ranges.get(lo) == seat - 1) start = lo;   // joins the range on its left
        Integer hi = ranges.higherKey(seat);                     // the range starting after seat
        if (hi != null && hi == seat + 1) end = ranges.remove(hi);  // joins the range on its right
        ranges.put(start, end);                                  // overwrites the left range if joined
    }

    static String chart(TreeMap<Integer, Integer> ranges) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<Integer, Integer> e : ranges.entrySet())
            sb.append(sb.isEmpty() ? "" : " ").append("[").append(e.getKey()).append(", ").append(e.getValue()).append("]");
        return sb.toString();
    }

    public static void main(String[] args) {
        TreeMap<Integer, Integer> ranges = new TreeMap<>();
        for (int seat : new int[]{5, 6, 1, 3, 2, 9, 7, 6, 8}) {
            sell(ranges, seat);
            System.out.println("sell " + seat + ": " + chart(ranges));
        }
    }
}
