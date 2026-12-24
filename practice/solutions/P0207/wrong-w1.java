// Wrong version w1 of P0207: A DFS that calls every visited course a cycle (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);
        boolean[] visited = new boolean[numCourses];
        for (int c = 0; c < numCourses; c++)
            if (!visited[c] && hasCycle(c, next, visited)) return false;
        return true;
    }

    private boolean hasCycle(int u, List<List<Integer>> next, boolean[] visited) {
        visited[u] = true;
        for (int v : next.get(u)) {
            if (visited[v]) return true;                 // seen before, so assumed to be a cycle
            if (hasCycle(v, next, visited)) return true;
        }
        return false;
    }
}
