// Wrong version w1 of ATDPP: Reading each edge as parent → child (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    static final long MOD = 1_000_000_007L;
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] ex = new int[n - 1], ey = new int[n - 1], children = new int[n + 2];
        for (int e = 0; e < n - 1; e++) {
            ex[e] = nextInt();
            ey[e] = nextInt();
            children[ex[e]]++;                                  // assumes x is always the parent of y
        }
        int[] start = new int[n + 2];
        for (int v = 1; v <= n; v++) start[v + 1] = start[v] + children[v];
        int[] adj = new int[n - 1], fill = start.clone();
        for (int e = 0; e < n - 1; e++) adj[fill[ex[e]]++] = ey[e];
        int[] parent = new int[n + 1], order = new int[n], stack = new int[n];
        int top = 0, size = 0;
        stack[top++] = 1;
        while (top > 0) {
            int v = stack[--top];
            order[size++] = v;
            for (int k = start[v]; k < start[v + 1]; k++) {
                parent[adj[k]] = v;
                stack[top++] = adj[k];
            }
        }
        long[] white = new long[n + 1], black = new long[n + 1];
        Arrays.fill(white, 1);
        Arrays.fill(black, 1);
        for (int idx = size - 1; idx > 0; idx--) {
            int v = order[idx], p = parent[v];
            white[p] = white[p] * ((white[v] + black[v]) % MOD) % MOD;
            black[p] = black[p] * white[v] % MOD;
        }
        System.out.println((white[1] + black[1]) % MOD);
    }
}
