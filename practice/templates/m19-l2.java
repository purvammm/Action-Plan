import java.util.*;

// Lesson 19.2 · Connectivity problems with union-find. Model first: what are the elements, what
// is a link, and which question about the groups is asked?
// Invariant: after the links read so far, find(a) == find(b) exactly when those links connect a
// and b. Read group facts (members, count, size) only through find, never through parent[].
class ConnectivityTemplates {

    static final class DSU {
        final int[] parent, size;
        int sets;

        DSU(int n) {
            parent = new int[n];
            size = new int[n];
            for (int i = 0; i < n; i++) {
                parent[i] = i;
                size[i] = 1;
            }
            sets = n;
        }

        int find(int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];        // path halving
                x = parent[x];
            }
            return x;
        }

        boolean union(int a, int b) {
            int ra = find(a), rb = find(b);
            if (ra == rb) return false;
            if (size[ra] < size[rb]) {
                int t = ra;
                ra = rb;
                rb = t;
            }
            parent[rb] = ra;
            size[ra] += size[rb];
            sets--;
            return true;
        }
    }

    // Cycle detection in an undirected graph: the index of the first edge, in input order, whose
    // ends are already connected by the edges before it, or -1 if the edges form a forest.
    static int firstEdgeClosingCycle(int n, int[][] edges) {
        DSU dsu = new DSU(n);
        for (int i = 0; i < edges.length; i++)
            if (!dsu.union(edges[i][0], edges[i][1])) return i;   // union says false: same root already
        return -1;
    }

    // The members of every group, each list in increasing order, groups in order of their first
    // member. Group by find(i): parent[i] may still point at a non-root.
    static List<List<Integer>> groups(DSU dsu) {
        Map<Integer, List<Integer>> byRoot = new LinkedHashMap<>();
        for (int i = 0; i < dsu.parent.length; i++)
            byRoot.computeIfAbsent(dsu.find(i), r -> new ArrayList<>()).add(i);
        return new ArrayList<>(byRoot.values());
    }

    // "Same" and "different" constraints: apply EVERY "same" link first, then test each
    // "different" pair. Testing a "different" pair early misses "same" links that come later.
    static boolean consistent(int n, int[][] same, int[][] different) {
        DSU dsu = new DSU(n);
        for (int[] s : same) dsu.union(s[0], s[1]);
        for (int[] d : different) if (dsu.find(d[0]) == dsu.find(d[1])) return false;
        return true;
    }

    // String keys (emails, station codes): a dense id per distinct key, assigned on first sight.
    static int idOf(Map<String, Integer> ids, String key) {
        Integer id = ids.get(key);
        if (id == null) {
            id = ids.size();
            ids.put(key, id);
        }
        return id;
    }

    // What varies: the elements (vertices, accounts, variables, string positions), the links
    // (edges, a shared email, an equation, a swap pair), and the read-out (the count, the first
    // edge that closes a cycle, the members of each group, a check of the "different" pairs).
}
