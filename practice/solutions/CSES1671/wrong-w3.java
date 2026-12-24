// Wrong version w3 of CSES1671: Treating a city as final when it is first reached (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), m = nextInt();
        List<List<int[]>> out = new ArrayList<>(n + 1);
        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());          // cities are numbered 1..n
        for (int i = 0; i < m; i++) {
            int a = nextInt(), b = nextInt(), c = nextInt();
            out.get(a).add(new int[]{b, c});                               // one-way flight a -> b
        }
        long[] dist = new long[n + 1];                                      // a route can be 10^5 flights of 10^9
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[1] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));   // {distance, city}
        pq.add(new long[]{0, 1});
        // Invariant: a city polled with d == dist[city] has its true shortest distance; any other entry
        // is a candidate, and it is stale once dist[city] has dropped below it.
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) continue;                                      // stale: u was settled earlier
            for (int[] e : out.get(u)) {
                long nd = d + e[1];
                if (dist[e[0]] == Long.MAX_VALUE) { dist[e[0]] = nd; pq.add(new long[]{nd, e[0]}); }
            }
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 1; i <= n; i++) sb.append(dist[i]).append(i < n ? ' ' : '\n');
        System.out.print(sb);                                               // one write for all n numbers
    }
}
