// Wrong version w3 of CSES1197: Running Bellman–Ford from every node (generated from the reference by tools/run-java.mjs)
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
        int[] from = new int[m], to = new int[m], length = new int[m];
        for (int i = 0; i < m; i++) { from[i] = nextInt(); to[i] = nextInt(); length[i] = nextInt(); }
        long inf = Long.MAX_VALUE / 4;
        for (int s = 1; s <= n; s++) {                 // every node as the start, one after another
            long[] dist = new long[n + 1];
            Arrays.fill(dist, inf);
            dist[s] = 0;
            int[] parent = new int[n + 1];
            int last = -1;
            for (int round = 1; round <= n; round++) {
                last = -1;
                for (int i = 0; i < m; i++)
                    if (dist[from[i]] < inf && dist[from[i]] + length[i] < dist[to[i]]) {
                        dist[to[i]] = dist[from[i]] + length[i];
                        parent[to[i]] = from[i];
                        last = to[i];
                    }
                if (last == -1) break;
            }
            if (last == -1) continue;
            int x = last;
            for (int i = 0; i < n; i++) x = parent[x];
            List<Integer> cycle = new ArrayList<>();
            cycle.add(x);
            for (int v = parent[x]; v != x; v = parent[v]) cycle.add(v);
            cycle.add(x);
            Collections.reverse(cycle);
            StringBuilder sb = new StringBuilder("YES\n");
            for (int i = 0; i < cycle.size(); i++) sb.append(cycle.get(i)).append(i + 1 < cycle.size() ? ' ' : '\n');
            System.out.print(sb);
            return;
        }
        System.out.println("NO");
    }
}
