class Brute {
    // Repeatedly take any untaken course whose prerequisites are all taken, checking every pair
    // each time. If no course is ready while some remain, they wait on each other: a cycle.
    // O(V * (V + E)) time.
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        boolean[] taken = new boolean[numCourses];
        for (int count = 0; count < numCourses; count++) {
            int pick = -1;
            for (int c = 0; c < numCourses && pick == -1; c++) {
                if (taken[c]) continue;
                boolean ready = true;
                for (int[] p : prerequisites) if (p[0] == c && !taken[p[1]]) { ready = false; break; }
                if (ready) pick = c;
            }
            if (pick == -1) return false;
            taken[pick] = true;
        }
        return true;
    }
}
