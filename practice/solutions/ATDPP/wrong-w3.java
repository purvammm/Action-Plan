// Wrong version w3 of ATDPP: Forgetting the last modulo (generated from the reference by tools/run-java.mjs)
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
        // Read the edges, then store every vertex's neighbours in one array:
        // the neighbours of v are adj[start[v]] .. adj[start[v + 1] - 1].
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
            adj[fill[ex[e]]++] = ey[e];                           // the edges are undirected:
            adj[fill[ey[e]]++] = ex[e];                           // store both directions
        }

        // Root the tree at 1 with an explicit stack instead of recursion (a path is 10^5 deep).
        // order lists every vertex after its parent.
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

        // white[v], black[v]: the valid colourings of v's subtree with v white, or with v black.
        long[] white = new long[n + 1], black = new long[n + 1];
        Arrays.fill(white, 1);                                    // empty products: a leaf has one of each
        Arrays.fill(black, 1);
        // Invariant: when vertex v is reached (children before parents), every child of v has already
        // been multiplied into white[v] and black[v], so both are final.
        for (int idx = n - 1; idx > 0; idx--) {
            int v = order[idx], p = parent[v];
            white[p] = white[p] * ((white[v] + black[v]) % MOD) % MOD;   // a white parent allows either colour
            black[p] = black[p] * white[v] % MOD;                        // a black parent needs a white child
        }
        System.out.println(white[1] + black[1]);
    }
}
