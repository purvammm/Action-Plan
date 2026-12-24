import java.io.*;
import java.util.*;

// Enumerates every simple cycle with a DFS (each cycle once, from its smallest node) and prints the
// first one whose length is negative, using the shortest edge for each ordered pair. Exponential,
// but fine for the small hidden tests.
public class Brute {
    static int n;
    static long[][] w;                        // shortest edge a -> b, or null-like Long.MAX_VALUE
    static boolean[] onPath;
    static List<Integer> path = new ArrayList<>(), found = null;

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); n = (int) st.nval;
        st.nextToken(); int m = (int) st.nval;
        w = new long[n + 1][n + 1];
        for (long[] row : w) Arrays.fill(row, Long.MAX_VALUE);
        for (int i = 0; i < m; i++) {
            st.nextToken(); int a = (int) st.nval;
            st.nextToken(); int b = (int) st.nval;
            st.nextToken(); long c = (long) st.nval;
            w[a][b] = Math.min(w[a][b], c);
        }
        onPath = new boolean[n + 1];
        for (int s = 1; s <= n && found == null; s++) { path.add(s); onPath[s] = true; dfs(s, s, 0); onPath[s] = false; path.clear(); }
        if (found == null) { System.out.println("NO"); return; }
        StringBuilder sb = new StringBuilder("YES\n");
        for (int v : found) sb.append(v).append(' ');
        System.out.println(sb.toString().trim());
    }

    static void dfs(int start, int u, long len) {
        if (found != null) return;
        if (w[u][start] != Long.MAX_VALUE && len + w[u][start] < 0) {
            found = new ArrayList<>(path);
            found.add(start);
            return;
        }
        for (int v = start + 1; v <= n; v++)
            if (!onPath[v] && w[u][v] != Long.MAX_VALUE) {
                onPath[v] = true; path.add(v);
                dfs(start, v, len + w[u][v]);
                path.remove(path.size() - 1); onPath[v] = false;
            }
    }
}
