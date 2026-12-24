import java.util.*;

class Brute {
    // Every bit mask is one choice of indexes; sort each chosen subset and keep it only the first
    // time it appears.
    public List<List<Integer>> subsetsWithDup(int[] nums) {
        Set<List<Integer>> seen = new LinkedHashSet<>();
        for (int mask = 0; mask < (1 << nums.length); mask++) {
            List<Integer> subset = new ArrayList<>();
            for (int i = 0; i < nums.length; i++) if ((mask >> i & 1) == 1) subset.add(nums[i]);
            Collections.sort(subset);
            seen.add(subset);
        }
        return new ArrayList<>(seen);
    }
}
