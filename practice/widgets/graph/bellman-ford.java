// Mirror of the graph/bellman-ford engine (src/app/widgets/graph.js): Bellman-Ford on a
// directed graph whose weights may be negative. Each round relaxes every edge from a copy of the
// previous round's distances (dist) into next, so after round k, dist[v] is the length of the
// shortest path from the source to v that uses at most k edges (LeetCode 787 relies on this).
// The loop stops early when a round changes nothing; a change in round n means a negative
// cycle. Long.MAX_VALUE stands for "not reached".
// Check: node tools/verify-widgets.mjs --only graph/bellman-ford
import java.util.*;

class BellmanFord {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> bellmanFord(in.integer("n"), in.intRows("edges"), in.integer("source"), in.integer("rounds")));
    }

    // @code-start
    static long[] bellmanFord(int n, int[][] edges, int source, int rounds) {
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[source] = 0;
        Steps.after("Start at the source", "dist", dist); // @step
        for (int round = 1; round <= rounds; round++) {
            long[] next = dist.clone();
            boolean changed = false;
            Steps.after("Start a round from a copy of dist", "round", round, "dist", dist, "next", next, "changed", changed); // @step
            for (int[] e : edges) {
                int u = e[0], v = e[1], w = e[2];
                if (!(dist[u] != Long.MAX_VALUE && dist[u] + w < next[v])) Steps.before("Relax every edge", "round", round, "u", u, "v", v, "w", w, "dist", dist, "next", next, "changed", changed); // @step
                if (dist[u] != Long.MAX_VALUE && dist[u] + w < next[v]) {
                    next[v] = dist[u] + w;
                    changed = true;
                    Steps.after("Relax every edge", "round", round, "u", u, "v", v, "w", w, "dist", dist, "next", next, "changed", changed); // @step
                }
            }
            dist = next;
            Steps.after("End the round", "round", round, "dist", dist, "changed", changed); // @step
            if (!changed) {
                break;
            }
        }
        Steps.before("Return the distances", "dist", dist); // @step
        return dist;
    }
    // @code-end
}
