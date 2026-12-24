// Mirror of the sorting/counting engine (src/app/widgets/sorting.js): counting sort for small
// values (0 to 9 here). It counts each value, turns the counts into prefix sums (count[v] = how
// many values are <= v), then places values from the right end of nums, each at --count[x]; going
// right to left keeps equal values in their input order, so the sort is stable. It compares no
// two values with each other.
// Check: node tools/verify-widgets.mjs --only sorting/counting
import java.util.*;

class Counting {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> countingSort(in.ints("nums")));
    }

    // @code-start
    static int[] countingSort(int[] nums) {
        int max = 0;
        for (int x : nums) {
            max = Math.max(max, x);
        }
        int[] count = new int[max + 1];
        Steps.after("Make one counter per value", "max", max, "count", count); // @step
        for (int x : nums) {
            count[x]++;
            Steps.after("Count each value", "x", x, "count", count); // @step
        }
        for (int v = 1; v <= max; v++) {
            count[v] += count[v - 1];
            Steps.after("Turn the counts into end positions", "v", v, "count", count); // @step
        }
        int[] out = new int[nums.length];
        for (int i = nums.length - 1; i >= 0; i--) {
            int x = nums[i];
            count[x]--;
            out[count[x]] = x;
            Steps.after("Place the values from the right", "i", i, "x", x, "count", count, "out", out); // @step
        }
        Steps.before("Return the sorted copy", "count", count, "out", out); // @step
        return out;
    }
    // @code-end
}
