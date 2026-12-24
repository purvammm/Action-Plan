import java.util.*;

// Rerooting: for every station of a tree network, the total number of hops to all other stations,
// in O(n). Pass 1 (children first) counts each subtree and the hops down into it from its top;
// pass 2 (parents first) moves the root across one track at a time.
public class Reroot {
    public static void main(String[] args) {
        int n = 8;
        int[][] tracks = {{0, 1}, {0, 2}, {2, 3}, {2, 4}, {4, 5}, {4, 6}, {6, 7}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] t : tracks) { adj.get(t[0]).add(t[1]); adj.get(t[1]).add(t[0]); }
        int[] parent = new int[n], order = new int[n];
        Arrays.fill(parent, -1);
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(0);
        seen[0] = true;
        int k = 0;
        while (!stack.isEmpty()) {
            int v = stack.pop();
            order[k++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        long[] size = new long[n], down = new long[n], total = new long[n];
        for (int i = n - 1; i >= 0; i--) {                       // pass 1: children before parents
            int v = order[i];
            size[v] += 1;
            if (parent[v] >= 0) { size[parent[v]] += size[v]; down[parent[v]] += down[v] + size[v]; }
        }
        total[0] = down[0];
        for (int i = 1; i < n; i++) {                            // pass 2: parents before children
            int c = order[i], p = parent[c];
            total[c] = total[p] - size[c] + (n - size[c]);       // size[c] stations get 1 closer, the rest 1 farther
        }
        long[] check = new long[n];                              // the slow way: a BFS from every station
        for (int s = 0; s < n; s++) {
            int[] dist = new int[n];
            Arrays.fill(dist, -1);
            ArrayDeque<Integer> q = new ArrayDeque<>();
            q.add(s);
            dist[s] = 0;
            while (!q.isEmpty()) {
                int v = q.poll();
                check[s] += dist[v];
                for (int u : adj.get(v)) if (dist[u] < 0) { dist[u] = dist[v] + 1; q.add(u); }
            }
        }
        int best = 0;
        for (int v = 1; v < n; v++) if (total[v] < total[best]) best = v;
        System.out.println("rerooting: " + Arrays.toString(total));
        System.out.println("BFS from each station: " + Arrays.toString(check));
        System.out.println("control room at station " + best + ", total " + total[best] + " hops");
    }
}
