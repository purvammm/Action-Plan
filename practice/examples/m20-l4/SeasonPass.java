import java.util.*;

/**
 * Lesson 20.4 · 0-1 BFS. A Rail Saathi season pass covers the Western line (Churchgate to
 * Andheri) and the Harbour stretch from Kurla to Vashi: those segments cost 0 tickets, and every
 * other segment needs 1 ticket. The fewest tickets from Churchgate to every station come from a
 * deque: a 0-segment puts its station at the front, a 1-segment at the back. Dijkstra agrees.
 */
public class SeasonPass {
    static final String[] STATION = {"Churchgate", "Dadar", "Bandra", "Andheri", "Ghatkopar", "Kurla", "Thane", "Vashi"};

    public static void main(String[] args) {
        int n = STATION.length;
        int[][] segments = {
            {0, 1, 0}, {1, 2, 0}, {2, 3, 0}, {1, 5, 1}, {5, 4, 1},
            {4, 3, 1}, {5, 7, 0}, {4, 6, 1}, {7, 6, 1}
        };
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] s : segments) { adj.get(s[0]).add(new int[]{s[1], s[2]}); adj.get(s[1]).add(new int[]{s[0], s[2]}); }

        int[] tickets = new int[n];
        Arrays.fill(tickets, Integer.MAX_VALUE);
        tickets[0] = 0;
        Deque<Integer> deque = new ArrayDeque<>();
        deque.offerFirst(0);
        List<String> polled = new ArrayList<>();
        int widest = 0;
        // Invariant: the deque's tickets values never decrease from front to back and span at most
        // two neighbouring values d and d + 1, so the front always has the smallest value waiting.
        while (!deque.isEmpty()) {
            widest = Math.max(widest, spread(deque, tickets));
            int u = deque.pollFirst();
            polled.add(STATION[u]);
            for (int[] e : adj.get(u)) {
                int v = e[0], w = e[1];
                if (tickets[u] + w < tickets[v]) {
                    tickets[v] = tickets[u] + w;
                    if (w == 0) deque.offerFirst(v); else deque.offerLast(v);
                }
            }
        }
        for (int v = 0; v < n; v++) System.out.printf("%-10s %d%n", STATION[v], tickets[v]);
        System.out.println("polled: " + String.join(", ", polled));
        System.out.println("largest difference inside the deque: " + widest);
        System.out.println("Dijkstra agrees: " + Arrays.equals(tickets, dijkstra(adj)));
    }

    static int spread(Deque<Integer> deque, int[] tickets) {
        int lo = Integer.MAX_VALUE, hi = Integer.MIN_VALUE;
        for (int v : deque) { lo = Math.min(lo, tickets[v]); hi = Math.max(hi, tickets[v]); }
        return hi - lo;
    }

    static int[] dijkstra(List<List<int[]>> adj) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[0] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));
        pq.add(new int[]{0, 0});
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            if (top[0] > dist[top[1]]) continue;
            for (int[] e : adj.get(top[1])) {
                if (top[0] + e[1] < dist[e[0]]) { dist[e[0]] = top[0] + e[1]; pq.add(new int[]{dist[e[0]], e[0]}); }
            }
        }
        return dist;
    }
}
