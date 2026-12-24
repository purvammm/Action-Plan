// Wrong version w3 of P0218: An event sweep with a subtraction comparator (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> getSkyline(int[][] buildings) {
        List<int[]> events = new ArrayList<>();
        for (int[] b : buildings) {
            events.add(new int[]{b[0], -b[2]});        // a start, stored with a negative height
            events.add(new int[]{b[1], b[2]});         // an end
        }
        events.sort((p, q) -> p[0] != q[0] ? p[0] - q[0] : p[1] - q[1]);   // subtraction
        TreeMap<Integer, Integer> heights = new TreeMap<>(Map.of(0, 1));    // height -> buildings
        List<List<Integer>> skyline = new ArrayList<>();
        int prev = 0;
        for (int[] e : events) {
            if (e[1] < 0) heights.merge(-e[1], 1, Integer::sum);
            else if (heights.merge(e[1], -1, Integer::sum) == 0) heights.remove(e[1]);
            int cur = heights.lastKey();
            if (cur != prev) { skyline.add(List.of(e[0], cur)); prev = cur; }
        }
        return skyline;
    }
}
