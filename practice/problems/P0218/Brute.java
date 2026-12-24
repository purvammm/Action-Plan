import java.util.*;

class Brute {
    // The outline is flat between building edges, so check every edge against every building:
    // the height on [x, next edge) is the tallest building with left <= x < right. O(n^2).
    public List<List<Integer>> getSkyline(int[][] buildings) {
        TreeSet<Integer> edges = new TreeSet<>();
        for (int[] b : buildings) { edges.add(b[0]); edges.add(b[1]); }
        List<List<Integer>> out = new ArrayList<>();
        int prev = 0;
        for (int x : edges) {
            int h = 0;
            for (int[] b : buildings) if (b[0] <= x && x < b[1]) h = Math.max(h, b[2]);
            if (h != prev) { out.add(List.of(x, h)); prev = h; }
        }
        return out;
    }
}
