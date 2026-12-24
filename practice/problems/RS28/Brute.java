import java.util.*;

class Brute {
    // Close each station in turn and count the groups of the others with a BFS:
    // O(n * (n + m)) time. A station is critical when the count goes up.
    public List<Integer> criticalJunctions(int n, int[][] segments) {
        List<List<Integer>> graph = new ArrayList<>();
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] s : segments) { graph.get(s[0]).add(s[1]); graph.get(s[1]).add(s[0]); }
        int before = groups(n, graph, -1);
        List<Integer> result = new ArrayList<>();
        for (int closed = 0; closed < n; closed++) if (groups(n, graph, closed) > before) result.add(closed);
        return result;
    }

    private int groups(int n, List<List<Integer>> graph, int closed) {
        boolean[] seen = new boolean[n];
        int count = 0;
        for (int s = 0; s < n; s++) {
            if (s == closed || seen[s]) continue;
            count++;
            ArrayDeque<Integer> queue = new ArrayDeque<>();
            queue.add(s);
            seen[s] = true;
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : graph.get(u)) if (v != closed && !seen[v]) { seen[v] = true; queue.add(v); }
            }
        }
        return count;
    }
}
