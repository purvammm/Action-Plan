// Wrong version w3 of P1834: Scanning every task before each start (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] getOrder(int[][] tasks) {
        int n = tasks.length;
        boolean[] done = new boolean[n];
        int[] order = new int[n];
        long time = 0;
        for (int k = 0; k < n; k++) {
            long earliest = Long.MAX_VALUE;
            for (int i = 0; i < n; i++) if (!done[i]) earliest = Math.min(earliest, tasks[i][0]);
            if (earliest > time) time = earliest;
            int best = -1;
            for (int i = 0; i < n; i++) {                  // O(n) per start
                if (done[i] || tasks[i][0] > time) continue;
                if (best == -1 || tasks[i][1] < tasks[best][1]) best = i;
            }
            done[best] = true;
            order[k] = best;
            time += tasks[best][1];
        }
        return order;
    }
}
