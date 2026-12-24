// Wrong version w3 of P0207: Returning true once the queue is empty (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) {                 // [a, b]: take b before a, so an edge b -> a
            next.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        // Invariant: every taken course came after all of its prerequisites; indegree[c] counts
        // c's prerequisites not yet taken; the queue holds exactly the untaken courses whose count is 0.
        ArrayDeque<Integer> ready = new ArrayDeque<>();
        for (int c = 0; c < numCourses; c++) if (indegree[c] == 0) ready.add(c);
        int taken = 0;
        while (!ready.isEmpty()) {
            int course = ready.poll();
            taken++;
            for (int c : next.get(course)) if (--indegree[c] == 0) ready.add(c);
        }
        return true;                                    // the count is never checked
    }
}
