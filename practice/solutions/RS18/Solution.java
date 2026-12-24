import java.util.*;

class Solution {
    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {
        if (source == target) return 0;
        int stops = 0;
        for (int[] line : lines) stops += line.length;
        // Nodes 0..stops-1: "on line i at its j-th station", numbered line by line.
        // Nodes stops..stops+n-1: "standing at station s, off every train".
        List<List<int[]>> next = new ArrayList<>(stops + n);
        for (int v = 0; v < stops + n; v++) next.add(new ArrayList<>());
        int[] dist = new int[stops + n];
        Arrays.fill(dist, Integer.MAX_VALUE);
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {cost, node}
        int id = 0;
        for (int i = 0; i < lines.length; i++) {
            for (int j = 0; j < lines[i].length; j++, id++) {
                int platform = stops + lines[i][j];
                next.get(id).add(new int[]{platform, 0});                 // getting off is free
                next.get(platform).add(new int[]{id, transferFee});       // boarding a line costs the fee
                if (j + 1 < lines[i].length) {                            // one hop, in either direction
                    next.get(id).add(new int[]{id + 1, fares[i][j]});
                    next.get(id + 1).add(new int[]{id, fares[i][j]});
                }
                if (lines[i][j] == source) { dist[id] = 0; pq.add(new int[]{0, id}); }   // the first boarding is free
            }
        }
        // Invariant: a node polled with d == dist[node] has its true cheapest cost; changing lines is the
        // path stop -> station -> stop, so it pays the fee exactly once, and staying on a line never pays it.
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int d = top[0], u = top[1];
            if (d > dist[u]) continue;                                    // stale entry
            Trace.row("settled", u >= stops ? "station " + (u - stops) : ((java.util.function.IntFunction<String>) x -> { int i = 0; while (x >= lines[i].length) { x -= lines[i].length; i++; } return "line " + i + " at station " + lines[i][x]; }).apply(u), "cost", d); // @trace
            if (u == stops + target) return d;                            // off the train at the target
            for (int[] e : next.get(u)) {
                int nd = d + e[1];
                if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.add(new int[]{nd, e[0]}); }
            }
        }
        return -1;                                                        // the target cannot be reached
    }
}
