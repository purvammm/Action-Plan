import java.util.*;

class Brute {
    // After each closure, build the graph of the segments that are still open and count its
    // connected groups with a BFS. O(q * (n + m)).
    public int[] groupsAfterClosures(int n, int[][] segments, int[] closures) {
        boolean[] closed = new boolean[segments.length];
        int[] answer = new int[closures.length];
        for (int k = 0; k < closures.length; k++) {
            closed[closures[k]] = true;
            List<List<Integer>> adj = new ArrayList<>();
            for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
            for (int s = 0; s < segments.length; s++)
                if (!closed[s]) { adj.get(segments[s][0]).add(segments[s][1]); adj.get(segments[s][1]).add(segments[s][0]); }
            boolean[] seen = new boolean[n];
            int groups = 0;
            for (int start = 0; start < n; start++) {
                if (seen[start]) continue;
                groups++;
                ArrayDeque<Integer> queue = new ArrayDeque<>();
                queue.add(start);
                seen[start] = true;
                while (!queue.isEmpty()) {
                    int u = queue.poll();
                    for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; queue.add(v); }
                }
            }
            answer[k] = groups;
        }
        return answer;
    }
}
