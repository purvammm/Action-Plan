import java.util.*;

// Lesson 13.4 · Try it: selling a seat that is already the first seat of a sold range.
public class LowerKeyBug {
    static void sell(TreeMap<Integer, Integer> ranges, int seat, boolean useLower) {
        Integer lo = useLower ? ranges.lowerKey(seat) : ranges.floorKey(seat);
        if (lo != null && ranges.get(lo) >= seat) return;
        int start = seat, end = seat;
        if (lo != null && ranges.get(lo) == seat - 1) start = lo;
        Integer hi = ranges.higherKey(seat);
        if (hi != null && hi == seat + 1) end = ranges.remove(hi);
        ranges.put(start, end);
    }

    public static void main(String[] args) {
        TreeMap<Integer, Integer> buggy = new TreeMap<>(Map.of(1, 3, 5, 7));
        TreeMap<Integer, Integer> fixed = new TreeMap<>(Map.of(1, 3, 5, 7));
        sell(buggy, 5, true);
        sell(fixed, 5, false);
        System.out.println("lowerKey: " + buggy);
        System.out.println("floorKey: " + fixed);
    }
}
