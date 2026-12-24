// Wrong version w1 of P0090: The skip rule with i > 0 instead of i > start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> subsetsWithDup(int[] nums) {
        int[] sorted = nums.clone();
        Arrays.sort(sorted);                               // equal values side by side
        List<List<Integer>> result = new ArrayList<>();
        backtrack(sorted, 0, new ArrayList<>(), result);
        return result;
    }

    // Invariant: path is a choice of values from nums[0..start) in index order, and among the
    // children of one call each distinct value is chosen once, at its first index from start.
    private void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> result) {
        result.add(new ArrayList<>(path));
        for (int i = start; i < nums.length; i++) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;       // skips at every depth
            path.add(nums[i]);
            backtrack(nums, i + 1, path, result);
            path.remove(path.size() - 1);
        }
    }
}
