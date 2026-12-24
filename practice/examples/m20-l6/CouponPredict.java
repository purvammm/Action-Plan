import java.util.*;

/**
 * Lesson 20.6 · the coupon network of CouponFare.java, now with two half-price coupons:
 * three layers, state = city + used * n with used = 0, 1 or 2. Predict the cheapest fare.
 */
public class CouponPredict {
    public static void main(String[] args) {
        int n = 4, layers = 3, src = 0, dst = 3;
        int[][] legs = {{0, 1, 300}, {1, 3, 300}, {0, 3, 800}, {0, 2, 450}, {2, 3, 350}};
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n * layers; i++) adj.add(new ArrayList<>());
        for (int[] l : legs) {
            for (int used = 0; used < layers; used++) {
                adj.get(l[0] + used * n).add(new int[]{l[1] + used * n, l[2]});                         // full fare
                if (used + 1 < layers) adj.get(l[0] + used * n).add(new int[]{l[1] + (used + 1) * n, l[2] / 2});   // coupon
            }
        }
        long[] dist = new long[n * layers];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[src] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, src});
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            int u = (int) top[1];
            if (top[0] > dist[u]) continue;
            for (int[] e : adj.get(u)) {
                if (top[0] + e[1] < dist[e[0]]) { dist[e[0]] = top[0] + e[1]; pq.add(new long[]{dist[e[0]], e[0]}); }
            }
        }
        long best = Long.MAX_VALUE;
        for (int used = 0; used < layers; used++) best = Math.min(best, dist[dst + used * n]);
        System.out.println("two coupons: " + best);
    }
}
