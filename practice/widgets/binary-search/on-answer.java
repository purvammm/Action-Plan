// Mirror of the binary-search/on-answer engine (src/app/widgets/binary-search.js): binary search
// on the answer with a monotonic predicate, the slowest eating speed that finishes in h hours
// (LeetCode 875, Koko Eating Bananas).
// Check: node tools/verify-widgets.mjs --only binary-search/on-answer
import java.util.Arrays;

class OnAnswer {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> minEatingSpeed(in.ints("piles"), in.integer("h")));
    }

    // @code-start
    static int minEatingSpeed(int[] piles, int h) {
        int lo = 1, hi = Arrays.stream(piles).max().getAsInt();
        Steps.after("Set up the answer range", "lo", lo, "hi", hi); // @step
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Steps.after("Try the middle speed", "lo", lo, "hi", hi, "mid", mid); // @step
            long hours = hoursAt(piles, mid);
            Steps.after("Test the predicate", "lo", lo, "hi", hi, "mid", mid, "hours", hours); // @step
            if (hours <= h) {
                hi = mid;
                Steps.after("Halve the range", "lo", lo, "hi", hi, "mid", mid, "hours", hours); // @step
            } else {
                lo = mid + 1;
                Steps.after("Halve the range", "lo", lo, "hi", hi, "mid", mid, "hours", hours); // @step
            }
        }
        Steps.before("Return the answer", "lo", lo, "hi", hi); // @step
        return lo;
    }

    static long hoursAt(int[] piles, int k) {
        long hours = 0;
        for (int p : piles) {
            hours += (p + k - 1) / k;
        }
        return hours;
    }
    // @code-end
}
