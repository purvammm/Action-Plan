// Wrong version w1 of P0218: Treating the right edge as part of the building (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> getSkyline(int[][] buildings) {
        TreeSet<Integer> edges = new TreeSet<>();               // the outline can only change here
        for (int[] b : buildings) { edges.add(b[0]); edges.add(b[1]); }
        // Entries are {height, right}: the tallest building that may still be standing on top.
        PriorityQueue<int[]> tallest = new PriorityQueue<>((p, q) -> Integer.compare(q[0], p[0]));
        List<List<Integer>> skyline = new ArrayList<>();
        int next = 0, prevHeight = 0;
        // Invariant: after the discard loop at x, every building with left <= x < right is in the
        // heap and the top is one of them, so the top's height is the outline on [x, next edge).
        for (int x : edges) {
            while (next < buildings.length && buildings[next][0] <= x) {
                tallest.offer(new int[]{buildings[next][2], buildings[next][1]});
                next++;
            }
            while (!tallest.isEmpty() && tallest.peek()[1] < x) tallest.poll();   // lazy deletion
            int height = tallest.isEmpty() ? 0 : tallest.peek()[0];
            if (height != prevHeight) {                         // a key point only where the height changes
                skyline.add(List.of(x, height));
                prevHeight = height;
            }
        }
        return skyline;
    }
}
