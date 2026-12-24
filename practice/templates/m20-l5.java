import java.util.*;

class MstTemplates {
    // Kruskal: edges {u, v, w} of an undirected graph with n vertices. Returns the total weight of
    // a minimum spanning tree, or -1 if the graph is not connected.
    // Invariant: the edges taken so far belong to some minimum spanning tree (cut property: the
    // lightest edge between two different components is safe); union-find holds the components.
    static long kruskal(int n, int[][] edges) {
        int[][] sorted = edges.clone();
        Arrays.sort(sorted, Comparator.comparingInt(e -> e[2]));      // never (a, b) -> a[2] - b[2]
        int[] parent = new int[n], size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        long total = 0;
        int taken = 0;
        for (int[] e : sorted) {
            int a = find(parent, e[0]), b = find(parent, e[1]);
            if (a == b) continue;                                     // would close a cycle
            if (size[a] < size[b]) { int t = a; a = b; b = t; }
            parent[b] = a;                                            // union by size
            size[a] += size[b];
            total += e[2];
            if (++taken == n - 1) break;                              // what varies: record the edge
        }
        return taken == n - 1 ? total : -1;
    }

    static int find(int[] parent, int x) {
        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }   // path halving
        return x;
    }

    // Prim with a heap and lazy deletion; adj.get(u) holds {v, w}. -1 if not connected.
    // Invariant: inTree is connected and is part of some minimum spanning tree; the heap holds
    // every edge from the tree to an outside vertex (and stale ones to vertices already inside).
    static long prim(List<List<int[]>> adj) {
        int n = adj.size(), added = 0;
        boolean[] inTree = new boolean[n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {w, v}
        pq.offer(new int[]{0, 0});
        long total = 0;
        while (!pq.isEmpty() && added < n) {
            int[] top = pq.poll();
            int u = top[1];
            if (inTree[u]) continue;                                  // stale: u joined by a lighter edge
            inTree[u] = true;
            added++;
            total += top[0];
            for (int[] e : adj.get(u)) if (!inTree[e[0]]) pq.offer(new int[]{e[1], e[0]});
        }
        return added == n ? total : -1;                           // what varies: edges built on the fly
    }
}
