class Brute {
    // Take any untaken course whose prerequisites are all taken, checking every pair each time;
    // if no course is ready, the untaken courses contain a cycle. O(V * (V + E)) time.
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        boolean[] taken = new boolean[numCourses];
        int[] order = new int[numCourses];
        for (int size = 0; size < numCourses; size++) {
            int pick = -1;
            for (int c = 0; c < numCourses && pick == -1; c++) {
                if (taken[c]) continue;
                boolean ready = true;
                for (int[] p : prerequisites) if (p[0] == c && !taken[p[1]]) { ready = false; break; }
                if (ready) pick = c;
            }
            if (pick == -1) return new int[0];
            taken[pick] = true;
            order[size] = pick;
        }
        return order;
    }
}
