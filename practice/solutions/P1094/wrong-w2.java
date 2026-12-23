// Wrong version w2 of P1094: Sorting events by location only (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean carPooling(int[][] trips, int capacity) {
        List<int[]> events = new ArrayList<>();               // {location, change in passengers}
        for (int[] t : trips) {
            events.add(new int[]{t[1], t[0]});
            events.add(new int[]{t[2], -t[0]});
        }
        events.sort(Comparator.comparingInt(e -> e[0]));      // ties keep their insertion order
        int onBoard = 0;
        for (int[] e : events) {
            onBoard += e[1];
            if (onBoard > capacity) return false;
        }
        return true;
    }
}
