// Mirror of the heap/top-k engine (src/app/widgets/heap.js): the k largest values kept in a
// min-heap of size k (the pattern of LeetCode 703 and 215, as in the reference solution of
// P0703). The heap is java.util.PriorityQueue itself, recorded in its own iteration order (its
// internal array), so the verifier also checks the JavaScript heap layout against the JDK's.
// Check: node tools/verify-widgets.mjs --only heap/top-k
import java.util.*;

class TopK {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> kthLargest(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static int kthLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        Steps.after("Start with an empty min-heap", "k", k, "heap", heap); // @step
        for (int x : nums) {
            heap.offer(x);
            Steps.after("Offer x", "x", x, "heap", heap); // @step
            if (heap.size() > k) {
                heap.poll();
                Steps.after("Drop the smallest when there are k + 1", "x", x, "heap", heap); // @step
            }
        }
        Steps.before("Return the root", "heap", heap, "returns", heap.peek()); // @step
        return heap.peek();
    }
    // @code-end
}
