// Wrong version w2 of CSES1666: Reading city 1's root only once (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    private static int[] parent, size;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    private static int find(int v) {
        while (parent[v] != v) {
            parent[v] = parent[parent[v]];        // path halving: skip a level on the way up
            v = parent[v];
        }
        return v;
    }

    // Joins the groups of a and b; returns false if they were already one group.
    private static boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;                          // hang the smaller tree under the larger root
        size[ra] += size[rb];
        return true;
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), m = nextInt();
        parent = new int[n + 1];
        size = new int[n + 1];
        for (int v = 1; v <= n; v++) { parent[v] = v; size[v] = 1; }
        for (int i = 0; i < m; i++) union(nextInt(), nextInt());
        StringBuilder roads = new StringBuilder();
        int k = 0;
        // Invariant: after city v is handled, cities 1..v are all connected to city 1, and k is the
        // number of groups among cities 1..v minus one: one new road for each group not yet reached.
        int root1 = find(1);                      // read once, before the unions below
        for (int v = 2; v <= n; v++) {
            if (find(v) != root1) {
                union(1, v);
                roads.append(1).append(' ').append(v).append('\n');
                k++;
            }
        }
        System.out.print(k + "\n" + roads);
    }
}
