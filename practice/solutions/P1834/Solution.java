import java.util.*;

class Solution {
    record Ready(int processing, int index) {}

    public int[] getOrder(int[][] tasks) {
        int n = tasks.length;
        Integer[] byArrival = new Integer[n];
        for (int i = 0; i < n; i++) byArrival[i] = i;
        Arrays.sort(byArrival, Comparator.comparingInt(i -> tasks[i][0]));    // keeps the original indices
        // Shortest processing time first; equal times go to the smaller index.
        Comparator<Ready> shortestFirst = Comparator.comparingInt(Ready::processing).thenComparingInt(Ready::index);
        PriorityQueue<Ready> ready = new PriorityQueue<>(shortestFirst);
        int[] order = new int[n];
        long clock = 0;                          // finish times reach about 10^14, beyond an int
        int next = 0;                            // byArrival[next] is the first task not yet queued
        // Invariant: just before each poll, ready holds exactly the tasks that have arrived by
        // `clock` and have not run, and order[0..k) is the processing order so far.
        for (int k = 0; k < n; k++) {
            if (ready.isEmpty()) clock = Math.max(clock, tasks[byArrival[next]][0]);   // idle until the next arrival
            while (next < n && tasks[byArrival[next]][0] <= clock) {
                int i = byArrival[next++];
                ready.offer(new Ready(tasks[i][1], i));
            }
            Trace.row("clock", clock, "waiting (processing, index)", ready.stream().sorted(shortestFirst).map(r -> "(" + r.processing() + ", " + r.index() + ")").collect(java.util.stream.Collectors.joining(" ")), "runs", ready.peek().index(), "free again at", clock + ready.peek().processing()); // @trace
            Ready task = ready.poll();
            order[k] = task.index();
            clock += task.processing();
        }
        return order;
    }
}
