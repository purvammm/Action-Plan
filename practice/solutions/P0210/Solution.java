import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) {             // [a, b] means b before a: edge b -> a
            next.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        // Invariant: order[0..size) lists courses after all their prerequisites; indegree[c] counts
        // c's prerequisites not yet in it; the queue holds exactly the courses outside it whose count is 0.
        ArrayDeque<Integer> ready = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) ready.add(i);
        int[] order = new int[numCourses];
        int size = 0;
        while (!ready.isEmpty()) {
            int course = ready.poll();
            order[size++] = course;
            for (int c : next.get(course)) if (--indegree[c] == 0) ready.add(c);
            Trace.row("taken", course, "order so far", Arrays.copyOf(order, size), "ready queue", new ArrayList<>(ready), "indegree", indegree.clone()); // @trace
        }
        return size == numCourses ? order : new int[0];   // fewer than n: a cycle remains
    }
}
