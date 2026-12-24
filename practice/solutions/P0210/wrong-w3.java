// Wrong version w3 of P0210: DFS with only a visited flag (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);
        boolean[] visited = new boolean[numCourses];
        ArrayDeque<Integer> finished = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (!visited[i]) dfs(i, next, visited, finished);
        int[] order = new int[numCourses];
        for (int i = 0; i < numCourses; i++) order[i] = finished.pop();
        return order;
    }

    private void dfs(int u, List<List<Integer>> next, boolean[] visited, ArrayDeque<Integer> finished) {
        visited[u] = true;
        for (int v : next.get(u)) if (!visited[v]) dfs(v, next, visited, finished);
        finished.push(u);          // u finishes after every course that depends on it
    }
}
