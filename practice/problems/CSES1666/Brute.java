import java.io.*;
import java.util.*;

// Finds the groups with an iterative depth-first search instead of union-find, then joins the first
// city of each group to the first city of the next group.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int m = (int) st.nval;
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v <= n; v++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            st.nextToken(); int a = (int) st.nval;
            st.nextToken(); int b = (int) st.nval;
            adj.get(a).add(b);
            adj.get(b).add(a);
        }
        boolean[] seen = new boolean[n + 1];
        List<Integer> firsts = new ArrayList<>();
        for (int v = 1; v <= n; v++) {
            if (seen[v]) continue;
            firsts.add(v);
            ArrayDeque<Integer> stack = new ArrayDeque<>();
            stack.push(v);
            seen[v] = true;
            while (!stack.isEmpty()) {
                int u = stack.pop();
                for (int w : adj.get(u)) if (!seen[w]) { seen[w] = true; stack.push(w); }
            }
        }
        StringBuilder sb = new StringBuilder();
        sb.append(firsts.size() - 1).append('\n');
        for (int i = 1; i < firsts.size(); i++) sb.append(firsts.get(i - 1)).append(' ').append(firsts.get(i)).append('\n');
        System.out.print(sb);
    }
}
