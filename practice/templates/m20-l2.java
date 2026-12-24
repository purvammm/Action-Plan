import java.util.*;

class DagDpTemplates {
    static final long NONE = Long.MIN_VALUE;                       // "no route reaches this vertex"
    static final long MOD = 1_000_000_007L;

    // Longest route from s in a weighted DAG; edges {u, v, w}, any sign of w. Returns best[],
    // with NONE for vertices that s cannot reach (CSES Longest Flight Route prints IMPOSSIBLE).
    // Invariant: when u leaves the queue, every edge into u has been pushed, so best[u] is final.
    static long[] longestFrom(int n, int[][] edges, int s) {
        List<List<int[]>> out = new ArrayList<>(n);
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        int[] indegree = new int[n];
        for (int[] e : edges) { out.get(e[0]).add(new int[]{e[1], e[2]}); indegree[e[1]]++; }
        long[] best = new long[n];
        Arrays.fill(best, NONE);
        best[s] = 0;                                              // what varies: the base case
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);
        int seen = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            seen++;
            for (int[] e : out.get(u)) {
                int v = e[0];
                if (best[u] != NONE) best[v] = Math.max(best[v], best[u] + e[1]);   // what varies:
                if (--indegree[v] == 0) queue.offer(v);                             // max, min, sum
            }
        }
        if (seen < n) throw new IllegalArgumentException("not a DAG: a DP over a cycle has no order");
        return best;
    }

    // Number of routes from s to every vertex, modulo 1e9 + 7, in a topological order.
    static long[] countFrom(int n, List<List<Integer>> out, int[] order, int s) {
        long[] ways = new long[n];
        ways[s] = 1;
        for (int u : order) {                                     // order from TopoTemplates.kahn
            if (ways[u] == 0) continue;
            for (int v : out.get(u)) ways[v] = (ways[v] + ways[u]) % MOD;
        }
        return ways;
    }

    // The pull form: memoised DFS. longest[u] = edges on the longest route that starts at u.
    // Values are computed in DFS finishing order, a reverse topological order. Recursion depth can
    // reach n: for n around 10^5, prefer Kahn's order or run on a thread with a larger stack.
    static int longestStart(int u, List<List<Integer>> out, int[] memo) {   // memo filled with -1
        if (memo[u] >= 0) return memo[u];                         // a memo, not a visited flag
        int best = 0;
        for (int v : out.get(u)) best = Math.max(best, 1 + longestStart(v, out, memo));
        return memo[u] = best;
    }
}
