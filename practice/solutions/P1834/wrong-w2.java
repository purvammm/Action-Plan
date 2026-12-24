// Wrong version w2 of P1834: Sorting the tasks and losing their indices (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] getOrder(int[][] tasks) {
        int n = tasks.length;
        Arrays.sort(tasks, Comparator.comparingInt(t -> t[0]));    // the tasks themselves move
        PriorityQueue<Integer> ready = new PriorityQueue<>((a, b) -> tasks[a][1] != tasks[b][1]
                ? Integer.compare(tasks[a][1], tasks[b][1]) : Integer.compare(a, b));
        int[] order = new int[n];
        long clock = 0;
        int next = 0;
        for (int k = 0; k < n; k++) {
            if (ready.isEmpty()) clock = Math.max(clock, tasks[next][0]);
            while (next < n && tasks[next][0] <= clock) ready.offer(next++);
            int task = ready.poll();
            order[k] = task;                                         // a position after sorting
            clock += tasks[task][1];
        }
        return order;
    }
}
