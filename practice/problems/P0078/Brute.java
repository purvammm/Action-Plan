import java.util.*;

class Brute {
    // Every bit mask from 0 to 2^n - 1 is one subset: bit i says whether nums[i] is in it.
    public List<List<Integer>> subsets(int[] nums) {
        List<List<Integer>> out = new ArrayList<>();
        for (int mask = 0; mask < (1 << nums.length); mask++) {
            List<Integer> subset = new ArrayList<>();
            for (int i = 0; i < nums.length; i++) if ((mask >> i & 1) == 1) subset.add(nums[i]);
            out.add(subset);
        }
        return out;
    }
}
