import java.io.*;
import java.util.*;

// Mutual reachability by brute force: a BFS from every planet, O(n * (n + m)) time and O(n^2) memory.
// Two planets share a kingdom exactly when each reaches the other. Fine for the small tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int m = (int) st.nval;
        List<List<Integer>> out = new ArrayList<>();
        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            st.nextToken(); int a = (int) st.nval;
            st.nextToken(); int b = (int) st.nval;
            out.get(a).add(b);
        }
        boolean[][] reach = new boolean[n + 1][n + 1];
        for (int s = 1; s <= n; s++) {
            ArrayDeque<Integer> queue = new ArrayDeque<>();
            queue.add(s);
            reach[s][s] = true;
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : out.get(u)) if (!reach[s][v]) { reach[s][v] = true; queue.add(v); }
            }
        }
        int[] label = new int[n + 1];
        int k = 0;
        for (int s = 1; s <= n; s++) {
            if (label[s] != 0) continue;
            k++;
            for (int t = 1; t <= n; t++) if (reach[s][t] && reach[t][s]) label[t] = k;
        }
        StringBuilder sb = new StringBuilder();
        sb.append(k).append('\n');
        for (int p = 1; p <= n; p++) sb.append(label[p]).append(p < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
