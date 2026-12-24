import java.util.*;

// Lesson 19.2 · The same 10 stations and 8 segments, counted two ways. Union-find answers "same
// group?" and "how many groups?"; a BFS over adjacency lists answers those too, and also "which
// route?", which union-find cannot.
public class TwoWays {
    static int[] parent, size;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                 // path halving
            x = parent[x];
        }
        return x;
    }

    static boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        return true;
    }

    // BFS from source over unvisited vertices; from[v] = the vertex v was reached from (-1 for source).
    static void bfs(List<List<Integer>> adj, int source, int[] from) {
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        from[source] = -1;
        queue.add(source);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : adj.get(u)) if (from[v] == -2) { from[v] = u; queue.add(v); }
        }
    }

    public static void main(String[] args) {
        String[] name = {"Delhi", "Agra", "Jaipur", "Kota", "Bhopal", "Lucknow", "Kanpur", "Patna", "Guwahati", "Shillong"};
        int[][] segments = {{0, 1}, {1, 2}, {2, 3}, {3, 4}, {0, 5}, {5, 6}, {6, 7}, {8, 9}};
        int n = name.length;

        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        int groups = n;
        for (int[] s : segments) if (union(s[0], s[1])) groups--;
        System.out.println("union-find: " + groups + " groups; Kota and Patna together: " + (find(3) == find(7)));

        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] s : segments) { adj.get(s[0]).add(s[1]); adj.get(s[1]).add(s[0]); }
        int[] from = new int[n];
        Arrays.fill(from, -2);                               // -2: not visited yet
        int bfsGroups = 0;
        for (int start = 0; start < n; start++) if (from[start] == -2) { bfsGroups++; bfs(adj, start, from); }
        Arrays.fill(from, -2);
        bfs(adj, 3, from);                                   // from Kota
        List<String> route = new ArrayList<>();
        for (int v = 7; v != -1; v = from[v]) route.add(name[v]);    // Patna back to Kota
        Collections.reverse(route);
        System.out.println("BFS:        " + bfsGroups + " groups; a route from Kota to Patna: " + String.join(" - ", route));
    }
}
