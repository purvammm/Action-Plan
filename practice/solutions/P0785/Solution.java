import java.util.*;

class Solution {
    public boolean isBipartite(int[][] graph) {
        int n = graph.length;
        int[] colour = new int[n];                        // 0 = not coloured yet; 1 and -1 = the two groups
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int start = 0; start < n; start++) {
            if (colour[start] != 0) continue;             // already coloured by an earlier search
            colour[start] = 1;                            // a new piece: either group will do
            queue.add(start);
            // Invariant: every coloured vertex has the opposite colour to the vertex that reached
            // it, and every edge from an already polled vertex joins two different colours.
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : graph[u]) {
                    if (colour[v] == 0) {
                        colour[v] = -colour[u];           // forced: the other group, set when queued
                        queue.add(v);
                    } else if (colour[v] == colour[u]) {
                        return false;                     // an edge inside one group: an odd cycle
                    }
                }
                Trace.row("polled", u, "colours", Arrays.stream(colour).mapToObj(c -> c == 1 ? "A" : c == -1 ? "B" : ".").collect(java.util.stream.Collectors.joining(" ")), "queue", new ArrayList<>(queue)); // @trace
            }
        }
        return true;
    }
}
