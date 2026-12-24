import java.util.*;

/**
 * Lesson 20.6 · two modelling moves in one run. Every Rail Saathi station needs the travel time
 * (minutes) to its nearest repair depot over one-way tracks. Running Dijkstra once per station
 * would be n runs. Instead: reverse every track (a route station -> depot becomes depot -> station
 * in the reversed graph) and add a virtual source joined to every depot by a 0-minute edge.
 * One Dijkstra from the virtual source gives every station's nearest depot.
 */
public class NearestDepot {
    static final String[] STATION = {"Howrah", "Bandel", "Barddhaman", "Kharagpur", "Asansol", "Durgapur", "Tatanagar"};

    public static void main(String[] args) {
        int n = STATION.length;
        int[] depots = {2, 3};                                         // Barddhaman and Kharagpur
        int[][] tracks = {                                             // one-way {from, to, minutes}
            {0, 1, 40}, {1, 2, 55}, {2, 5, 50}, {5, 4, 35}, {4, 2, 90},
            {0, 3, 120}, {3, 6, 135}, {6, 4, 150}, {1, 0, 45}, {5, 2, 45}, {6, 3, 130}
        };
        int source = n;                                                // the virtual source
        List<List<int[]>> rev = new ArrayList<>();
        for (int i = 0; i <= n; i++) rev.add(new ArrayList<>());
        for (int[] t : tracks) rev.get(t[1]).add(new int[]{t[0], t[2]}); // reversed: to -> from
        for (int d : depots) rev.get(source).add(new int[]{d, 0});

        long[] dist = new long[n + 1];
        int[] nearest = new int[n + 1];
        Arrays.fill(dist, Long.MAX_VALUE);
        Arrays.fill(nearest, -1);
        dist[source] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, source});
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            int u = (int) top[1];
            if (top[0] > dist[u]) continue;
            for (int[] e : rev.get(u)) {
                int v = e[0];
                if (top[0] + e[1] < dist[v]) {
                    dist[v] = top[0] + e[1];
                    nearest[v] = (u == source) ? v : nearest[u];        // the depot this route ends at
                    pq.add(new long[]{dist[v], v});
                }
            }
        }
        for (int v = 0; v < n; v++) {
            System.out.printf("%-11s %s%n", STATION[v], dist[v] == Long.MAX_VALUE ? "no depot reachable" : dist[v] + " min to " + STATION[nearest[v]]);
        }
    }
}
