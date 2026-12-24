import java.util.*;

// Lesson 19.1 · Disjoint sets from scratch: union by size and path compression.
// Invariant: the parent links form one tree per set and each root names its set, so
// find(a) == find(b) exactly when the unions so far connect a and b, and sets == the number of
// roots. A tree link says "same set"; it is not an edge of the input graph.
class UnionFindTemplates {

    static final class DSU {
        private final int[] parent, size;    // size[r] is meaningful only while r is a root
        private int sets;

        DSU(int n) {
            parent = new int[n];
            size = new int[n];
            for (int i = 0; i < n; i++) {
                parent[i] = i;                // every element starts as its own root
                size[i] = 1;
            }
            sets = n;
        }

        // Path halving: each node on the way up skips to its grandparent. Iterative, so a long
        // path cannot overflow the stack. O(α(n)) amortised together with union by size.
        int find(int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        }

        // True when a and b were in different sets, so a real merge happened.
        boolean union(int a, int b) {
            int ra = find(a), rb = find(b);   // link ROOTS, never the elements themselves
            if (ra == rb) return false;       // already one set: no size change, no count change
            if (size[ra] < size[rb]) {
                int t = ra;
                ra = rb;
                rb = t;
            }
            parent[rb] = ra;                  // the smaller tree goes under: heights stay <= log2 n
            size[ra] += size[rb];
            sets--;
            return true;
        }

        boolean connected(int a, int b) {
            return find(a) == find(b);        // compare roots, not parent[a] and parent[b]
        }

        int sizeOf(int x) {
            return size[find(x)];
        }

        int sets() {
            return sets;
        }
    }

    // Full path compression, recursive: every node on the path ends up pointing at the root.
    // Safe with union by size (depth <= log2 n, at most 16 for 10^5); without it a chain of 10^5 overflows.
    static int findRecursive(int[] parent, int x) {
        if (parent[x] != x) parent[x] = findRecursive(parent, parent[x]);
        return parent[x];
    }

    // Keys that are not 0..n-1 (emails, station codes): give each a dense id once.
    static int idOf(Map<String, Integer> ids, String key) {
        Integer id = ids.get(key);
        if (id == null) {
            id = ids.size();
            ids.put(key, id);
        }
        return id;
    }

    // What varies: the elements (vertices, cells r * cols + c, accounts, variables), what counts as
    // a link, and what you read at the end (sets(), sizeOf, the members grouped by find).
    static int countGroups(int n, int[][] links) {
        DSU dsu = new DSU(n);
        for (int[] e : links) dsu.union(e[0], e[1]);
        return dsu.sets();
    }
}
