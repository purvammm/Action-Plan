// Mirror of the array/prefix-count engine (src/app/widgets/array.js): count the subarrays that
// sum to k with prefix sums and a map from sum to count, querying before inserting
// (LeetCode 560). Lesson 5.4 (src/content/modules/m05/m05-l4.js) traces it.
// Check: node tools/verify-widgets.mjs --only array/prefix-count
import java.util.*;

class PrefixCount {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> subarraySum(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static int subarraySum(int[] nums, int k) {
        Map<Integer, Integer> seen = new HashMap<>();
        seen.put(0, 1);
        int sum = 0, count = 0;
        Steps.after("Set up the map", "sum", sum, "count", count, "seen", seen); // @step
        for (int i = 0; i < nums.length; i++) {
            sum += nums[i];
            Steps.after("Add nums[i] to the sum", "i", i, "sum", sum, "count", count, "seen", seen); // @step
            count += seen.getOrDefault(sum - k, 0);
            Steps.after("Count subarrays ending at i", "i", i, "sum", sum, "sum - k", sum - k, "count", count, "seen", seen); // @step
            seen.merge(sum, 1, Integer::sum);
            Steps.after("Record the prefix sum", "i", i, "sum", sum, "count", count, "seen", seen); // @step
        }
        Steps.before("Return the answer", "sum", sum, "count", count, "seen", seen); // @step
        return count;
    }
    // @code-end
}
