// Mirror of the array/two-sum-map engine (src/app/widgets/array.js): two sum with a hash map
// (LeetCode 1), as in the reference solution of P0001: look up the partner value before inserting
// nums[i], so a value never pairs with itself. LeetCode promises a pair; this version returns
// [-1, -1] when there is none, so the visualiser accepts any input.
// Check: node tools/verify-widgets.mjs --only array/two-sum-map
import java.util.*;

class TwoSumMap {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> twoSum(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        Steps.after("Start with an empty map", "seen", seen); // @step
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            Steps.after("Work out the partner value", "i", i, "need", need, "seen", seen); // @step
            Integer j = seen.get(need);
            if (j != null) {
                Steps.before("Query before inserting", "i", i, "need", need, "j", j, "seen", seen, "returns", new int[]{j, i}); // @step
                return new int[]{j, i};
            }
            seen.put(nums[i], i);
            Steps.after("Query before inserting", "i", i, "need", need, "j", j, "seen", seen); // @step
        }
        Steps.before("Report that no pair exists", "seen", seen, "returns", new int[]{-1, -1}); // @step
        return new int[]{-1, -1};
    }
    // @code-end
}
