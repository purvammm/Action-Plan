import java.util.*;

class Brute {
    // Bellman-Ford: relax every link n - 1 times. O(n * E), and correct for any non-negative delays.
    public int networkDelayTime(int[][] times, int n, int k) {
        long inf = Long.MAX_VALUE / 4;
        long[] dist = new long[n + 1];
        Arrays.fill(dist, inf);
        dist[k] = 0;
        for (int round = 1; round < n; round++)
            for (int[] t : times)
                if (dist[t[0]] < inf && dist[t[0]] + t[2] < dist[t[1]]) dist[t[1]] = dist[t[0]] + t[2];
        long answer = 0;
        for (int v = 1; v <= n; v++) {
            if (dist[v] >= inf) return -1;
            answer = Math.max(answer, dist[v]);
        }
        return (int) answer;
    }
}
