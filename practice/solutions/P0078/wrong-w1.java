// Wrong version w1 of P0078: Recording the path itself instead of a copy (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> subsets(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();
        backtrack(nums, 0, new ArrayList<>(), result);
        return result;
    }

    // Invariant: path holds the values chosen so far, in index order, all from nums[0..start);
    // each call is one node of the decision tree and records exactly one subset, its path.
    private void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> result) {
        result.add(path);                                 // the same list object every time
        for (int i = start; i < nums.length; i++) {
            path.add(nums[i]);                            // choose nums[i]
            backtrack(nums, i + 1, path, result);         // explore the subsets that continue after i
            path.remove(path.size() - 1);                 // un-choose
        }
    }
}
