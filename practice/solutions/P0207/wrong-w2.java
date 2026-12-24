// Wrong version w2 of P0207: A DFS that forgets which courses it has cleared (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);
        boolean[] onPath = new boolean[numCourses];
        for (int c = 0; c < numCourses; c++)
            if (hasCycle(c, next, onPath)) return false;
        return true;
    }

    private boolean hasCycle(int u, List<List<Integer>> next, boolean[] onPath) {
        onPath[u] = true;
        for (int v : next.get(u))
            if (onPath[v] || hasCycle(v, next, onPath)) return true;
        onPath[u] = false;                               // correct, but finished courses are searched again
        return false;
    }
}
