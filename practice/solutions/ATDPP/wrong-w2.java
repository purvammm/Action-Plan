// Wrong version w2 of ATDPP: An int modulus and int counts (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    static final int MOD = 1_000_000_007;
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] ex = new int[n - 1], ey = new int[n - 1], degree = new int[n + 2];
        for (int e = 0; e < n - 1; e++) {
            ex[e] = nextInt();
            ey[e] = nextInt();
            degree[ex[e]]++;
            degree[ey[e]]++;
        }
        int[] start = new int[n + 2];
        for (int v = 1; v <= n; v++) start[v + 1] = start[v] + degree[v];
        int[] adj = new int[2 * (n - 1)], fill = start.clone();
        for (int e = 0; e < n - 1; e++) {
            adj[fill[ex[e]]++] = ey[e];
            adj[fill[ey[e]]++] = ex[e];
        }
        int[] parent = new int[n + 1], order = new int[n], stack = new int[n];
        int top = 0, size = 0;
        stack[top++] = 1;
        while (top > 0) {
            int v = stack[--top];
            order[size++] = v;
            for (int k = start[v]; k < start[v + 1]; k++) {
                int u = adj[k];
                if (u != parent[v]) {
                    parent[u] = v;
                    stack[top++] = u;
                }
            }
        }
        int[] white = new int[n + 1], black = new int[n + 1];   // int counts: products overflow
        Arrays.fill(white, 1);
        Arrays.fill(black, 1);
        for (int idx = n - 1; idx > 0; idx--) {
            int v = order[idx], p = parent[v];
            white[p] = white[p] * ((white[v] + black[v]) % MOD) % MOD;
            black[p] = black[p] * white[v] % MOD;
        }
        System.out.println((white[1] + black[1]) % MOD);
    }
}
