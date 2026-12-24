// Mirror of the heap/two-heaps engine (src/app/widgets/heap.js): a running median with two heaps
// (LeetCode 295), as in the reference solution of P0295: low is a max-heap of the smaller half and
// high a min-heap of the larger half. Each value goes into low, low's largest moves to high, and
// high gives its smallest back when it holds more than low. Both heaps are java.util.PriorityQueue
// and are recorded in their own iteration order (the internal array), so the verifier also checks
// the JavaScript heap layout against the JDK's.
// Check: node tools/verify-widgets.mjs --only heap/two-heaps
import java.util.*;

class TwoHeaps {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            low.clear();
            high.clear();
            runningMedian(in.ints("values"));
        });
    }

    // @code-start
    static PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());
    static PriorityQueue<Integer> high = new PriorityQueue<>();

    static List<Double> runningMedian(int[] values) {
        List<Double> medians = new ArrayList<>();
        Steps.after("Start with two empty heaps", "low", low, "high", high, "medians", medians); // @step
        for (int x : values) {
            addNum(x);
            double median = findMedian();
            medians.add(median);
            Steps.after("Read the median from the tops", "x", x, "low", low, "high", high, "median", median, "medians", medians); // @step
        }
        Steps.before("Return the medians", "low", low, "high", high, "medians", medians); // @step
        return medians;
    }

    static void addNum(int x) {
        low.offer(x);
        high.offer(low.poll());
        Steps.after("Pass low's largest to high", "x", x, "low", low, "high", high); // @step
        if (high.size() <= low.size()) Steps.before("Rebalance so that low is not smaller", "x", x, "low", low, "high", high); // @step
        if (high.size() > low.size()) {
            low.offer(high.poll());
            Steps.after("Rebalance so that low is not smaller", "x", x, "low", low, "high", high); // @step
        }
    }

    static double findMedian() {
        if (low.size() > high.size()) {
            return low.peek();
        }
        return (low.peek() + high.peek()) / 2.0;
    }
    // @code-end
}
