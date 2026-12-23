// Wrong version w1 of P0210: Reversed edge direction (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> next = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) {             // [a, b] means b before a: edge b -> a
            next.get(p[0]).add(p[1]);
            indegree[p[1]]++;
        }
        // Invariant: the queue holds exactly the courses whose prerequisites are all in order[0..size).
        ArrayDeque<Integer> ready = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) ready.add(i);
        int[] order = new int[numCourses];
        int size = 0;
        while (!ready.isEmpty()) {
            int course = ready.poll();
            order[size++] = course;
            for (int c : next.get(course)) if (--indegree[c] == 0) ready.add(c);
        }
        return size == numCourses ? order : new int[0];   // fewer than n: a cycle remains
    }
}
