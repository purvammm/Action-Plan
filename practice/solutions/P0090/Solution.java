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
        Trace.row("start", start, "path", new ArrayList<>(path), "i", "", "action", "record " + path, "subsets so far", result.size()); // @trace
        for (int i = start; i < nums.length; i++) {
            Trace.row("start", start, "path", new ArrayList<>(path), "i", i, "action", i > start && nums[i] == nums[i - 1] ? "skip " + nums[i] + ": same value as nums[i - 1] at this depth" : "choose " + nums[i], "subsets so far", result.size()); // @trace
            if (i > start && nums[i] == nums[i - 1]) continue;   // same value at the same depth: same subtree
            path.add(nums[i]);
            backtrack(nums, i + 1, path, result);
            path.remove(path.size() - 1);
        }
    }
}
