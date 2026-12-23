import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        // Invariant: when index i is reached, seen maps every value in nums[0..i) to an index
        // where it occurs. Only earlier elements are in the map, so nothing pairs with itself.
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];                  // the partner value; |need| <= 2 * 10^9 fits in an int
            Integer j = seen.get(need);                   // query first...
            Trace.row("i", i, "nums[i]", nums[i], "need", need, "seen (before insert)", new TreeMap<>(seen), "seen.get(need)", j); // @trace
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);                         // ...then insert
        }
        throw new IllegalArgumentException("no pair adds up to target");   // the contract rules this out
    }
}
