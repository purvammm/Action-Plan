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
            Trace.row("taken course", course, "taken so far", taken, "ready queue", new ArrayList<>(ready), "indegree", indegree.clone()); // @trace
        }
        return taken == numCourses;                     // fewer: the rest are blocked by a cycle
    }
}
