// Wrong version w2 of CSES1197: Printing the parent chain without reversing it (generated from the reference by tools/run-java.mjs)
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
        long[] dist = new long[n + 1];       // all 0, as if a new start node had a 0-length edge to every node
        int[] parent = new int[n + 1];
        int last = -1;
        // Invariant: after round k, every dist[v] is the length of a walk that ends at v (starting anywhere)
        // and is at most the shortest such walk with k edges; parent[v] is the node v was last improved from.
        for (int round = 1; round <= n; round++) {
            last = -1;
            for (int i = 0; i < m; i++)
                if (dist[from[i]] + length[i] < dist[to[i]]) {
                    dist[to[i]] = dist[from[i]] + length[i];
                    parent[to[i]] = from[i];
                    last = to[i];
                }
            if (last == -1) break;           // a round without a change: no negative cycle
        }
        if (last == -1) { System.out.println("NO"); return; }
        int x = last;                        // improved in round n, so a negative cycle exists
        for (int i = 0; i < n; i++) x = parent[x];   // n steps back along parent: now x lies on the cycle
        List<Integer> cycle = new ArrayList<>();
        cycle.add(x);
        for (int v = parent[x]; v != x; v = parent[v]) cycle.add(v);
        cycle.add(x);
        StringBuilder sb = new StringBuilder("YES\n");
        for (int i = 0; i < cycle.size(); i++) sb.append(cycle.get(i)).append(i + 1 < cycle.size() ? ' ' : '\n');
        System.out.print(sb);
    }
}
