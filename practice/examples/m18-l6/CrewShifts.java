import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Deque;
import java.util.List;

// Lesson 18.6: two-colouring. Rail Saathi must split its crew into a day shift and a night shift so
// that two crew members who clash never share a shift. BFS gives the first member of each group
// shift 0 and every neighbour the other shift; an edge between two members of the same shift is a
// clash that no split can avoid, and the BFS parents turn it into an odd cycle to show the planner.
// Run:  java --source 21 CrewShifts.java
public class CrewShifts {
    static String plan(int n, int[][] clashes) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : clashes) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] shift = new int[n], parent = new int[n], depth = new int[n];
        Arrays.fill(shift, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        for (int s = 0; s < n; s++) {                      // every group, not only the first
            if (shift[s] != -1) continue;
            shift[s] = 0;
            parent[s] = -1;
            queue.offer(s);
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : adj.get(u)) {
                    if (shift[v] == -1) {
                        shift[v] = 1 - shift[u];           // a neighbour gets the other shift
                        parent[v] = u;
                        depth[v] = depth[u] + 1;
                        queue.offer(v);
                    } else if (shift[v] == shift[u]) {
                        return "impossible, odd cycle " + oddCycle(u, v, parent, depth);
                    }
                }
            }
        }
        return "shifts " + Arrays.toString(shift);
    }

    // Walk both ends up the BFS tree to their meeting point; with the clash edge that is a cycle of
    // length depth[u] + depth[v] - 2 * depth[meet] + 1, odd because u and v have the same depth parity.
    static String oddCycle(int u, int v, int[] parent, int[] depth) {
        List<Integer> left = new ArrayList<>(), right = new ArrayList<>();
        while (depth[u] > depth[v]) { left.add(u); u = parent[u]; }
        while (depth[v] > depth[u]) { right.add(v); v = parent[v]; }
        while (u != v) { left.add(u); right.add(v); u = parent[u]; v = parent[v]; }
        left.add(u);
        Collections.reverse(right);
        left.addAll(right);
        StringBuilder sb = new StringBuilder();
        for (int x : left) sb.append(x).append(" - ");
        sb.append(left.get(0));
        return sb + " (" + left.size() + " members)";
    }

    public static void main(String[] args) {
        System.out.println("8 crew, 7 clashes: " + plan(8, new int[][]{{0, 1}, {1, 2}, {2, 3}, {3, 0}, {4, 5}, {5, 6}, {6, 7}}));
        System.out.println("with clash 4-6 added: " + plan(8, new int[][]{{0, 1}, {1, 2}, {2, 3}, {3, 0}, {4, 5}, {5, 6}, {6, 7}, {4, 6}}));
        System.out.println("a 5-member ring: " + plan(5, new int[][]{{0, 1}, {1, 2}, {2, 3}, {3, 4}, {4, 0}}));
    }
}
