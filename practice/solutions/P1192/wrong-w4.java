// Wrong version w4 of P1192: Removing each connection and searching again (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> criticalConnections(int n, List<List<Integer>> connections) {
        List<List<Integer>> critical = new ArrayList<>();
        for (int skip = 0; skip < connections.size(); skip++) {      // try removing each connection
            List<List<Integer>> graph = new ArrayList<>();
            for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
            for (int e = 0; e < connections.size(); e++) {
                if (e == skip) continue;
                int a = connections.get(e).get(0), b = connections.get(e).get(1);
                graph.get(a).add(b);
                graph.get(b).add(a);
            }
            int from = connections.get(skip).get(0), to = connections.get(skip).get(1);
            boolean[] seen = new boolean[n];
            ArrayDeque<Integer> queue = new ArrayDeque<>();
            queue.add(from);
            seen[from] = true;
            while (!queue.isEmpty()) {
                int u = queue.poll();
                for (int v : graph.get(u)) if (!seen[v]) { seen[v] = true; queue.add(v); }
            }
            if (!seen[to]) critical.add(connections.get(skip));   // the two ends fell apart
        }
        return critical;
    }
}
