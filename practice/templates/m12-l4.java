import java.util.*;

// Lesson 12.4 · Heaps inside algorithms: two heaps, a k-way merge and a regret heap.
class HeapAlgorithmTemplates {

    // ---------------------------------------------------------------- two heaps: a running median
    // Invariant: every value in low <= every value in high, and low.size() is high.size() or one more,
    // so the median is low's top (odd count) or the mean of the two tops (even count).
    static List<Double> runningMedians(int[] values) {
        PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());   // max-heap: smaller half
        PriorityQueue<Integer> high = new PriorityQueue<>();                           // min-heap: larger half
        List<Double> out = new ArrayList<>();
        for (int x : values) {
            low.offer(x);
            high.offer(low.poll());                       // the largest of the smaller half moves up
            if (high.size() > low.size()) low.offer(high.poll());
            out.add(low.size() > high.size() ? low.peek() : ((long) low.peek() + high.peek()) / 2.0);
        }
        return out;
    }

    // ---------------------------------------------------------------- k-way merge
    record Cursor(int value, int list, int index) {}

    // Merges k sorted arrays with N values in total: O(N log k) time, O(k) heap space.
    static int[] mergeSorted(int[][] lists) {
        PriorityQueue<Cursor> heap = new PriorityQueue<>(
                Comparator.comparingInt(Cursor::value).thenComparingInt(Cursor::list));   // ties: lower list first
        int total = 0;
        for (int i = 0; i < lists.length; i++) {
            total += lists[i].length;
            if (lists[i].length > 0) heap.offer(new Cursor(lists[i][0], i, 0));
        }
        int[] out = new int[total];
        int w = 0;
        // Invariant: the heap holds the first unread value of every list that has one,
        // so its root is the smallest value not yet written.
        while (!heap.isEmpty()) {
            Cursor c = heap.poll();
            out[w++] = c.value();
            int next = c.index() + 1;
            if (next < lists[c.list()].length) heap.offer(new Cursor(lists[c.list()][next], c.list(), next));
        }
        return out;
    }

    // ---------------------------------------------------------------- greedy with a regret heap
    // Unit jobs {deadline, profit}, one job per day: the most total profit. O(n log n).
    // What varies: what is kept (profits, climbs, fuel), and what "too many" means.
    static long maxProfit(int[][] jobs) {
        int[][] byDeadline = jobs.clone();
        Arrays.sort(byDeadline, Comparator.comparingInt(j -> j[0]));
        PriorityQueue<Integer> kept = new PriorityQueue<>();       // min-heap: the cheapest accepted job on top
        long total = 0;
        for (int[] j : byDeadline) {
            // Invariant: kept is a most profitable feasible set among the jobs seen so far.
            kept.offer(j[1]);
            total += j[1];
            if (kept.size() > j[0]) total -= kept.poll();          // over capacity: undo the worst choice
        }
        return total;
    }
}
