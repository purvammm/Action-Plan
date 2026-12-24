import java.util.*;

// Rail Saathi posts security guards on a branch network: a tree of n stations joined by n - 1
// tracks. A guard at station v costs cost[v] rupees a day and watches v and every station next to
// it. Every station must be watched; minimise the daily cost. Three numbers per station, filled
// from the leaves up in an order made with an explicit stack, so a long line needs no recursion.
public class StationGuards {
    static final long INF = Long.MAX_VALUE / 4;                  // "impossible", safe to add a few times

    // has[v]:     v has a guard; v's whole subtree is watched.
    // covered[v]: v has no guard but a child has one; the subtree is watched.
    // needs[v]:   no guard at v or at any child; v waits for its parent; the rest is watched.
    static long cheapest(int n, int[][] edges, long[] cost) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }   // both directions
        int[] parent = new int[n], order = new int[n];
        Arrays.fill(parent, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(0);
        boolean[] seen = new boolean[n];
        seen[0] = true;
        int size = 0;
        while (!stack.isEmpty()) {                               // every station lands after its parent
            int v = stack.pop();
            order[size++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        long[] has = new long[n], covered = new long[n], needs = new long[n];
        // Invariant: when v is reached in reverse order, every child of v already has its three values.
        for (int idx = n - 1; idx >= 0; idx--) {
            int v = order[idx];
            long h = cost[v], need = 0, cov = 0, extra = INF;
            for (int c : adj.get(v)) {
                if (c == parent[v]) continue;
                h += Math.min(has[c], Math.min(covered[c], needs[c]));   // v's guard watches c anyway
                need = Math.min(INF, need + covered[c]);                 // no guard at v or at any child
                long free = Math.min(has[c], covered[c]);                // c watched without help from v
                cov += free;
                extra = Math.min(extra, has[c] - free);                  // cheapest way to give one child a guard
            }
            has[v] = h;
            needs[v] = need;
            covered[v] = extra >= INF ? INF : cov + extra;               // a leaf has no child to watch it
        }
        return Math.min(has[0], covered[0]);
    }

    // Lesson 14.7's rule, which ignores costs: a guard at every station that has a child waiting.
    static long greedyHigh(int n, int[][] edges, long[] cost) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] parent = new int[n], order = new int[n], state = new int[n];   // 0 waits, 1 watched, 2 guard
        Arrays.fill(parent, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(0);
        boolean[] seen = new boolean[n];
        seen[0] = true;
        int size = 0;
        while (!stack.isEmpty()) {
            int v = stack.pop();
            order[size++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        long total = 0;
        for (int idx = n - 1; idx >= 0; idx--) {
            int v = order[idx];
            boolean waiting = false, guarded = false;
            for (int c : adj.get(v)) if (c != parent[v]) { waiting |= state[c] == 0; guarded |= state[c] == 2; }
            state[v] = waiting || (parent[v] < 0 && !guarded) ? 2 : guarded ? 1 : 0;
            if (state[v] == 2) total += cost[v];
        }
        return total;
    }

    static long bruteForce(int n, int[][] edges, long[] cost) {   // every set of stations: 2^n sets
        long best = INF;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean[] watched = new boolean[n];
            long total = 0;
            for (int v = 0; v < n; v++) if ((mask & (1 << v)) != 0) { watched[v] = true; total += cost[v]; }
            for (int[] e : edges) {
                if ((mask & (1 << e[0])) != 0) watched[e[1]] = true;
                if ((mask & (1 << e[1])) != 0) watched[e[0]] = true;
            }
            boolean all = true;
            for (boolean w : watched) all &= w;
            if (all) best = Math.min(best, total);
        }
        return best;
    }

    public static void main(String[] args) {
        // A hub that costs 100 with three cheap neighbours: guarding the hub is the obvious move.
        int[][] star = {{0, 1}, {0, 2}, {0, 3}};
        long[] hubCosts = {100, 1, 1, 1};
        System.out.println("hub 100, three stations of 1: " + cheapest(4, star, hubCosts) + ", guards as high as possible: " + greedyHigh(4, star, hubCosts));
        Random rnd = new Random(23);
        int agree = 0;
        for (int t = 0; t < 2000; t++) {
            int n = 1 + rnd.nextInt(12);
            int[][] edges = new int[n - 1][];
            for (int v = 1; v < n; v++) edges[v - 1] = new int[]{rnd.nextInt(v), v};   // a random tree
            long[] cost = new long[n];
            for (int v = 0; v < n; v++) cost[v] = 1 + rnd.nextInt(9);
            if (cheapest(n, edges, cost) == bruteForce(n, edges, cost)) agree++;
        }
        System.out.println("random networks: " + agree + " of 2000 match the brute force");
        int n = 100_000;
        int[][] line = new int[n - 1][];
        for (int v = 1; v < n; v++) line[v - 1] = new int[]{v - 1, v};
        long[] ones = new long[n];
        Arrays.fill(ones, 1);
        System.out.println("a line of 100000 stations: " + cheapest(n, line, ones) + " guards");
    }
}
