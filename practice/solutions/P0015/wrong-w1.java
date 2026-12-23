// Wrong version w1 of P0015: No skip for the first value (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);                                       // equal values become neighbours
        List<List<Integer>> triples = new ArrayList<>();
        int n = nums.length;
        for (int i = 0; i < n - 2 && nums[i] <= 0; i++) {        // a positive smallest value cannot reach 0
            int lo = i + 1, hi = n - 1;
            // Invariant: every zero-sum triple that starts with nums[i] and is not recorded yet
            // has its other two values at positions inside [lo, hi].
            while (lo < hi) {
                int sum = nums[i] + nums[lo] + nums[hi];
                if (sum < 0) lo++;
                else if (sum > 0) hi--;
                else {
                    triples.add(List.of(nums[i], nums[lo], nums[hi]));
                    lo++;
                    hi--;
                    while (lo < hi && nums[lo] == nums[lo - 1]) lo++;   // skip copies of the second value
                }
            }
        }
        return triples;
    }
}
