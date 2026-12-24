// Mirror of the array/at-most-k engine (src/app/widgets/array.js): the number of subarrays with at
// most k distinct values, with a window that shrinks while it holds more than k (the building
// block of LeetCode 992: exactly k = atMostK(k) - atMostK(k - 1)). freq counts the values in the
// window; a value whose count falls to 0 leaves the map, so distinct == freq.size().
// Check: node tools/verify-widgets.mjs --only array/at-most-k
import java.util.*;

class AtMostK {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> atMostK(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static int atMostK(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        int left = 0, distinct = 0, count = 0;
        Steps.after("Start with an empty window", "left", left, "distinct", distinct, "count", count, "freq", freq); // @step
        for (int right = 0; right < nums.length; right++) {
            if (freq.merge(nums[right], 1, Integer::sum) == 1) {
                distinct++;
            }
            Steps.before("Add nums[right] to the window", "right", right, "left", left, "distinct", distinct, "count", count, "freq", freq); // @step
            while (distinct > k) {
                if (freq.merge(nums[left], -1, Integer::sum) == 0) {
                    freq.remove(nums[left]);
                    distinct--;
                }
                left++;
                Steps.after("Shrink while more than k are distinct", "right", right, "left", left, "distinct", distinct, "count", count, "freq", freq); // @step
            }
            count += right - left + 1;
            Steps.after("Count the subarrays that end at right", "right", right, "left", left, "distinct", distinct, "count", count, "freq", freq); // @step
        }
        Steps.before("Return the count", "left", left, "distinct", distinct, "count", count, "freq", freq); // @step
        return count;
    }
    // @code-end
}
