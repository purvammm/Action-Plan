// Wrong version w1 of RS18: One state per station, remembering the line of the cheapest arrival (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {
        if (source == target) return 0;
        List<List<int[]>> hops = new ArrayList<>();                 // station -> {next station, fare, line}
        for (int s = 0; s < n; s++) hops.add(new ArrayList<>());
        for (int i = 0; i < lines.length; i++)
            for (int j = 0; j + 1 < lines[i].length; j++) {
                hops.get(lines[i][j]).add(new int[]{lines[i][j + 1], fares[i][j], i});
                hops.get(lines[i][j + 1]).add(new int[]{lines[i][j], fares[i][j], i});
            }
        int[] best = new int[n], lineIn = new int[n];              // one cost and one line per station
        Arrays.fill(best, Integer.MAX_VALUE);
        Arrays.fill(lineIn, -1);
        best[source] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));
        pq.add(new int[]{0, source});
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int d = top[0], s = top[1];
            if (d > best[s]) continue;
            if (s == target) return d;
            for (int[] h : hops.get(s)) {
                int fee = lineIn[s] == -1 || lineIn[s] == h[2] ? 0 : transferFee;
                int nd = d + h[1] + fee;
                if (nd < best[h[0]]) { best[h[0]] = nd; lineIn[h[0]] = h[2]; pq.add(new int[]{nd, h[0]}); }
            }
        }
        return -1;
    }
}
