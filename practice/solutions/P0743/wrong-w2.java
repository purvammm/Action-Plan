// Wrong version w2 of P0743: Not checking for unreachable nodes (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        List<List<int[]>> out = new ArrayList<>();
        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());      // nodes are numbered 1..n
        for (int[] t : times) out.get(t[0]).add(new int[]{t[1], t[2]});
        int[] dist = new int[n + 1];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[k] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {time, node}
        pq.add(new int[]{0, k});
        // Invariant: a node polled with d == dist[node] has its true shortest time; any other entry
        // in the queue is only a candidate, and it is stale once dist[node] has dropped below it.
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int d = top[0], u = top[1];
            if (d > dist[u]) continue;                                  // stale: u was settled earlier
            for (int[] e : out.get(u)) {
                int v = e[0], nd = d + e[1];
                if (nd < dist[v]) { dist[v] = nd; pq.add(new int[]{nd, v}); }
            }
        }
        int answer = 0;
        for (int v = 1; v <= n; v++) {
            answer = Math.max(answer, dist[v]);
        }
        return answer;
    }
}
