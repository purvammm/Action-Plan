// Wrong version w1 of P0001: Inserting before querying (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        // Invariant: when index i is reached, seen maps every value in nums[0..i) to an index
        // where it occurs. Only earlier elements are in the map, so nothing pairs with itself.
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];                  // the partner value; |need| <= 2 * 10^9 fits in an int
            seen.put(nums[i], i);                         // inserted too early
            Integer j = seen.get(need);
            if (j != null) return new int[]{j, i};
        }
        throw new IllegalArgumentException("no pair adds up to target");   // the contract rules this out
    }
}
