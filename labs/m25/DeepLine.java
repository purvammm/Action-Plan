import java.util.*;

// Module 25 lab · how deep can a recursive low-link search go in Java?
// Usage: java --source 21 DeepLine.java
// A line of n stations (0 - 1 - 2 - ... - n-1) makes the search n levels deep. The same
// articulation-point search runs recursively on the main thread, recursively on a thread with a
// large stack, and iteratively. On a line, every station except the two ends is critical.
public class DeepLine {
    static int[][] lineAdj(int n) {
        int[][] adj = new int[n][];
        for (int u = 0; u < n; u++) {
            if (n == 1) adj[u] = new int[0];
            else if (u == 0) adj[u] = new int[]{1};
            else if (u == n - 1) adj[u] = new int[]{n - 2};
            else adj[u] = new int[]{u - 1, u + 1};
        }
        return adj;
    }

    static int[][] adj;
    static int[] disc, low;
    static boolean[] cut;
    static int timer;

    static void dfs(int u, int parent) {
        disc[u] = low[u] = timer++;
        int children = 0;
        for (int v : adj[u]) {
            if (v == parent) continue;
            if (disc[v] == -1) {
                children++;
                dfs(v, u);
                low[u] = Math.min(low[u], low[v]);
                if (parent != -1 && low[v] >= disc[u]) cut[u] = true;
            } else low[u] = Math.min(low[u], disc[v]);
        }
        if (parent == -1 && children >= 2) cut[u] = true;
    }

    static String recursive(int n) {
        adj = lineAdj(n);
        disc = new int[n];
        low = new int[n];
        cut = new boolean[n];
        Arrays.fill(disc, -1);
        timer = 0;
        try {
            for (int s = 0; s < n; s++) if (disc[s] == -1) dfs(s, -1);
        } catch (StackOverflowError e) {
            return "StackOverflowError";
        }
        return count(cut) + " critical stations";
    }

    static String iterative(int n) {
        int[][] g = lineAdj(n);
        int[] d = new int[n], l = new int[n], parent = new int[n], next = new int[n], children = new int[n], stack = new int[n];
        boolean[] c = new boolean[n];
        Arrays.fill(d, -1);
        int t = 0;
        for (int s = 0; s < n; s++) {
            if (d[s] != -1) continue;
            int top = 0;
            stack[top++] = s;
            parent[s] = -1;
            d[s] = l[s] = t++;
            while (top > 0) {
                int u = stack[top - 1];
                if (next[u] < g[u].length) {
                    int v = g[u][next[u]++];
                    if (v == parent[u]) continue;
                    if (d[v] == -1) { parent[v] = u; children[u]++; d[v] = l[v] = t++; stack[top++] = v; }
                    else l[u] = Math.min(l[u], d[v]);
                } else {
                    top--;
                    int p = parent[u];
                    if (p != -1) {
                        l[p] = Math.min(l[p], l[u]);
                        if (parent[p] != -1 && l[u] >= d[p]) c[p] = true;
                    } else if (children[u] >= 2) c[u] = true;
                }
            }
        }
        return count(c) + " critical stations";
    }

    static int count(boolean[] b) { int k = 0; for (boolean x : b) if (x) k++; return k; }

    static void time(String label, int n, java.util.function.IntFunction<String> run) {
        long t0 = System.nanoTime();
        String r = run.apply(n);
        System.out.printf("  %-32s n = %,9d: %s (%d ms)%n", label, n, r, (System.nanoTime() - t0) / 1_000_000);
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("recursive search on the main thread (default stack):");
        for (int n : new int[]{1_000, 10_000, 100_000}) time("recursive, main thread", n, DeepLine::recursive);

        System.out.println("recursive search on a thread created with a 256 MB stack:");
        Thread big = new Thread(null, () -> {
            for (int n : new int[]{100_000, 1_000_000}) time("recursive, 256 MB thread", n, DeepLine::recursive);
        }, "deep", 1L << 28);
        big.start();
        big.join();

        System.out.println("iterative search with an explicit stack (main thread):");
        for (int n : new int[]{100_000, 1_000_000}) time("iterative, main thread", n, DeepLine::iterative);
    }
}
