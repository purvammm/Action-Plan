// Wrong version w3 of CSES1683: Tarjan's algorithm with ArrayDeque.contains (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    private static List<List<Integer>> out;
    private static int[] disc, low, kingdom;
    private static int timer, k;
    private static final ArrayDeque<Integer> stack = new ArrayDeque<>();

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), m = nextInt();
        out = new ArrayList<>();
        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { int a = nextInt(), b = nextInt(); out.get(a).add(b); }
        disc = new int[n + 1];
        low = new int[n + 1];
        kingdom = new int[n + 1];
        for (int s = 1; s <= n; s++) if (disc[s] == 0) dfs(s);
        StringBuilder sb = new StringBuilder();
        sb.append(k).append('\n');
        for (int p = 1; p <= n; p++) sb.append(kingdom[p]).append(p < n ? ' ' : '\n');
        System.out.print(sb);
    }

    private static void dfs(int u) {                      // Tarjan's algorithm
        disc[u] = low[u] = ++timer;
        stack.push(u);
        for (int v : out.get(u)) {
            if (disc[v] == 0) { dfs(v); low[u] = Math.min(low[u], low[v]); }
            else if (stack.contains(v)) low[u] = Math.min(low[u], disc[v]);   // a linear scan
        }
        if (low[u] == disc[u]) {                           // u is the first planet of its kingdom
            k++;
            int v;
            do { v = stack.pop(); kingdom[v] = k; } while (v != u);
        }
    }
}
