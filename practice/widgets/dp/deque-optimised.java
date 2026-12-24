// Mirror of the dp/deque-optimised engine (src/app/widgets/dp.js): dp[i] = fees[i] + the
// smallest dp value among the k stations before i (RS24 Cheapest Hops, as in its reference
// solution). A deque of station indices whose dp values increase from front to back keeps the
// minimum of the window at its front: stations more than k back leave the front, and stations
// no cheaper than the newest leave the back. The deque is recorded front first.
// Check: node tools/verify-widgets.mjs --only dp/deque-optimised
import java.util.*;

class DequeOptimised {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> cheapestHops(in.ints("fees"), in.integer("k")));
    }

    // @code-start
    static long cheapestHops(int[] fees, int k) {
        int n = fees.length;
        Steps.after("Read the input", "n", n, "k", k); // @step
        long[] dp = new long[n];
        Steps.after("Name the state", "n", n, "k", k, "dp", dp); // @step
        dp[0] = fees[0];
        ArrayDeque<Integer> deque = new ArrayDeque<>();
        deque.addLast(0);
        Steps.after("Start at station 0", "dp", dp, "deque", deque); // @step
        for (int i = 1; i < n; i++) {
            while (deque.peekFirst() < i - k) {
                deque.pollFirst();
                Steps.after("Drop stations out of reach", "i", i, "deque", deque, "dp", dp); // @step
            }
            dp[i] = dp[deque.peekFirst()] + fees[i];
            Steps.after("Hop from the cheapest station in reach", "i", i, "deque", deque, "dp", dp); // @step
            while (!deque.isEmpty() && dp[deque.peekLast()] >= dp[i]) {
                deque.pollLast();
                Steps.after("Keep the deque increasing", "i", i, "deque", deque, "dp", dp); // @step
            }
            deque.addLast(i);
            Steps.after("Keep the deque increasing", "i", i, "deque", deque, "dp", dp); // @step
        }
        Steps.before("Return the answer", "dp", dp, "deque", deque); // @step
        return dp[n - 1];
    }
    // @code-end
}
