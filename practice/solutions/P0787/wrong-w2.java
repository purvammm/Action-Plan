// Wrong version w2 of P0787: Dijkstra with a visited flag per city (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        List<List<int[]>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        for (int[] f : flights) out.get(f[0]).add(new int[]{f[1], f[2]});
        boolean[] done = new boolean[n];                         // one flag per city
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(s -> s[0]));
        pq.add(new int[]{0, src, 0});                             // {price, city, flights used}
        while (!pq.isEmpty()) {
            int[] s = pq.poll();
            int price = s[0], city = s[1], used = s[2];
            if (city == dst) return price;
            if (done[city]) continue;                             // ignores how many flights were used
            done[city] = true;
            if (used == k + 1) continue;
            for (int[] e : out.get(city)) pq.add(new int[]{price + e[1], e[0], used + 1});
        }
        return -1;
    }
}
