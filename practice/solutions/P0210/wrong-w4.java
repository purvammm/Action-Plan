// Wrong version w4 of P0210: Scanning every pair each time a course is taken (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) indegree[p[0]]++;
        ArrayDeque<Integer> ready = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) ready.add(i);
        int[] order = new int[numCourses];
        int size = 0;
        while (!ready.isEmpty()) {
            int course = ready.poll();
            order[size++] = course;
            for (int[] p : prerequisites)            // every pair, for every course taken
                if (p[1] == course && --indegree[p[0]] == 0) ready.add(p[0]);
        }
        return size == numCourses ? order : new int[0];
    }
}
