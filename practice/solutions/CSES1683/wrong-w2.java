// Wrong version w2 of CSES1683: Pass 2 on the original teleporters (generated from the reference by tools/run-java.mjs)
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
        int[] a = new int[m], b = new int[m];
        for (int i = 0; i < m; i++) { a[i] = nextInt(); b[i] = nextInt(); }
        int[][] out = lists(n, a, b), rev = lists(n, b, a);     // teleporters and their reverses

        // Pass 1: an iterative DFS on the teleporters; order[] lists the planets as they finish.
        int[] order = new int[n], stack = new int[n], next = new int[n + 1];
        boolean[] seen = new boolean[n + 1];
        int finished = 0;
        for (int s = 1; s <= n; s++) {
            if (seen[s]) continue;
            int top = 0;
            stack[top++] = s;
            seen[s] = true;
            while (top > 0) {
                int u = stack[top - 1];
                if (next[u] < out[u].length) {                   // try u's next teleporter
                    int v = out[u][next[u]++];
                    if (!seen[v]) { seen[v] = true; stack[top++] = v; }
                } else order[finished++] = stack[--top];         // u is done: it finishes now
            }
        }

        // Pass 2: in decreasing finish time, search the reversed teleporters from each unlabelled
        // planet. Invariant: the unlabelled planet that finished last lies in a kingdom that no
        // other unlabelled kingdom can reach, so reversed edges lead only to its own planets.
        int[] kingdom = new int[n + 1];                          // 0 = no kingdom yet
        int k = 0;
        for (int i = n - 1; i >= 0; i--) {
            int s = order[i];
            if (kingdom[s] != 0) continue;
            kingdom[s] = ++k;
            int top = 0;
            stack[top++] = s;
            while (top > 0) {
                int u = stack[--top];
                for (int v : out[u]) if (kingdom[v] == 0) { kingdom[v] = k; stack[top++] = v; }
            }
        }

        StringBuilder sb = new StringBuilder();
        sb.append(k).append('\n');
        for (int p = 1; p <= n; p++) sb.append(kingdom[p]).append(p < n ? ' ' : '\n');
        System.out.print(sb);
    }

    /** lists[u] holds every to[i] with from[i] == u, as an int array (no boxing). */
    private static int[][] lists(int n, int[] from, int[] to) {
        int[] count = new int[n + 1];
        for (int x : from) count[x]++;
        int[][] lists = new int[n + 1][];
        for (int u = 0; u <= n; u++) lists[u] = new int[count[u]];
        for (int i = 0; i < from.length; i++) lists[from[i]][--count[from[i]]] = to[i];
        return lists;
    }
}
