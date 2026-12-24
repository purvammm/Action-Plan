import java.util.*;

// Lesson 19.3 · Union-find as a tool: links arrive in order (of time, height or weight), and the
// groups only ever merge. Extra facts about a group live at its root and are combined on a merge.
// Invariant: after the links with key <= k have been added, find(a) == find(b) exactly when those
// links connect a and b, and every root's data describes exactly the members of its set.
class UnionFindToolTemplates {

    static final class DSU {
        final int[] parent, size;
        final long[] total;                    // extra data per set: valid at roots only
        int sets;

        DSU(int n, long[] value) {
            parent = new int[n];
            size = new int[n];
            total = new long[n];
            for (int i = 0; i < n; i++) {
                parent[i] = i;
                size[i] = 1;
                total[i] = value[i];
            }
            sets = n;
        }

        int find(int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];   // path halving
                x = parent[x];
            }
            return x;
        }

        boolean union(int a, int b) {
            int ra = find(a), rb = find(b);
            if (ra == rb) return false;          // combine nothing twice
            if (size[ra] < size[rb]) {
                int t = ra;
                ra = rb;
                rb = t;
            }
            parent[rb] = ra;
            size[ra] += size[rb];
            total[ra] += total[rb];              // what varies: sum, min, max, a count of special members
            sets--;
            return true;
        }

        long totalOf(int x) {
            return total[find(x)];               // read through find: x may not be a root
        }
    }

    // Edges {u, v, key}: the smallest key k such that the edges with key <= k connect s and t, or
    // -1 if all of them together do not. This is the bottleneck (minimax) value: no route from s to
    // t avoids an edge with key >= k, and the edges up to k contain a route.
    static int firstConnectingKey(int n, int[][] edges, int s, int t) {
        if (s == t) return -1;                   // what varies: the contract for s == t (often 0)
        int[][] byKey = edges.clone();
        Arrays.sort(byKey, Comparator.comparingInt(e -> e[2]));   // never (x, y) -> x[2] - y[2]
        DSU dsu = new DSU(n, new long[n]);
        for (int[] e : byKey) {
            dsu.union(e[0], e[1]);
            if (dsu.find(s) == dsu.find(t)) return e[2];
        }
        return -1;
    }

    // The number of groups after each link arrives, in arrival order: one O(α(n)) union per link.
    static int[] groupsAfterEach(int n, int[][] links) {
        DSU dsu = new DSU(n, new long[n]);
        int[] groups = new int[links.length];
        for (int i = 0; i < links.length; i++) {
            dsu.union(links[i][0], links[i][1]);
            groups[i] = dsu.sets;
        }
        return groups;
    }

    // The sorted-edge loop that Kruskal (lesson 20.5) builds on: keep an edge only when it joins
    // two different groups. Returns the total key of the kept edges (a minimum spanning forest).
    static long keepJoiningEdges(int n, int[][] edges) {
        int[][] byKey = edges.clone();
        Arrays.sort(byKey, Comparator.comparingInt(e -> e[2]));
        DSU dsu = new DSU(n, new long[n]);
        long kept = 0;
        for (int[] e : byKey) if (dsu.union(e[0], e[1])) kept += e[2];
        return kept;
    }
}
