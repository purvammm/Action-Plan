import java.util.*;

/**
 * Lesson 20.3 · the cheapest fare from Ahmedabad to every city of a small Rail Saathi network
 * (segments run both ways, fares in rupees), with Dijkstra on a PriorityQueue and lazy deletion.
 * Prints each fare with its route (from the parent array), the order in which cities were
 * settled, and how much work the queue did.
 */
public class FareDijkstra {
    static final String[] CITY = {"Ahmedabad", "Vadodara", "Surat", "Mumbai", "Pune", "Nashik", "Indore"};

    public static void main(String[] args) {
        int n = CITY.length;
        int[][] segments = {
            {0, 1, 120}, {1, 2, 150}, {0, 2, 300}, {2, 3, 250}, {1, 6, 410},
            {2, 5, 280}, {5, 3, 180}, {3, 4, 120}, {5, 4, 200}, {6, 5, 350}
        };
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] s : segments) {
            adj.get(s[0]).add(new int[]{s[1], s[2]});
            adj.get(s[1]).add(new int[]{s[0], s[2]});
        }

        long[] dist = new long[n];
        int[] parent = new int[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        Arrays.fill(parent, -1);
        dist[0] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong((long[] e) -> e[0]).thenComparingLong(e -> e[1]));
        pq.add(new long[]{0, 0});
        List<String> settled = new ArrayList<>();
        int polls = 0, stale = 0, improved = 0;
        // Invariant: an entry polled with d == dist[u] is the cheapest fare to u; every settled city
        // is final, and dist[v] for the others is the cheapest fare using settled cities only.
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            polls++;
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) { stale++; continue; }               // a cheaper entry for u came out earlier
            settled.add(CITY[u]);
            for (int[] e : adj.get(u)) {
                int v = e[0];
                if (d + e[1] < dist[v]) {
                    dist[v] = d + e[1];
                    parent[v] = u;
                    pq.add(new long[]{dist[v], v});
                    improved++;
                }
            }
        }
        System.out.println("city        fare  route");
        for (int v = 0; v < n; v++) System.out.printf("%-10s %5d  %s%n", CITY[v], dist[v], route(parent, v));
        System.out.println("settled in order: " + String.join(", ", settled));
        System.out.println("polls " + polls + ", stale entries skipped " + stale + ", improvements " + improved);
    }

    static String route(int[] parent, int v) {
        List<String> path = new ArrayList<>();
        for (int x = v; x != -1; x = parent[x]) path.add(CITY[x]);
        Collections.reverse(path);
        return String.join(" -> ", path);
    }
}
