import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);                                       // equal values become neighbours
        List<List<Integer>> triples = new ArrayList<>();
        int n = nums.length;
        for (int i = 0; i < n - 2 && nums[i] <= 0; i++) {        // a positive smallest value cannot reach 0
            if (i > 0 && nums[i] == nums[i - 1]) continue;       // same first value, same triples again
            int lo = i + 1, hi = n - 1;
            // Invariant: every zero-sum triple that starts with nums[i] and is not recorded yet
            // has its other two values at positions inside [lo, hi].
            while (lo < hi) {
                int sum = nums[i] + nums[lo] + nums[hi];
                Trace.row("i", i, "lo", lo, "hi", hi, "values", new int[]{nums[i], nums[lo], nums[hi]}, "sum", sum, "action", sum < 0 ? "lo++" : sum > 0 ? "hi--" : "record, move both"); // @trace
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
