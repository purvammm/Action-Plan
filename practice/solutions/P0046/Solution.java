import java.util.*;

class Solution {
    public List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();
        backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);
        return result;
    }

    // Invariant: used[i] is true exactly for the indexes whose values are in path, in the order
    // they were chosen; the call records every permutation that begins with path, once each.
    private void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> result) {
        Trace.row("depth", path.size(), "path", new ArrayList<>(path), "used", used.clone(), "permutations so far", result.size() + (path.size() == nums.length ? 1 : 0)); // @trace
        if (path.size() == nums.length) {              // every position is filled
            result.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;                     // each value at most once per permutation
            used[i] = true;                            // choose nums[i] for the next position
            path.add(nums[i]);
            backtrack(nums, used, path, result);       // explore
            path.remove(path.size() - 1);              // un-choose: undo both changes
            used[i] = false;
        }
    }
}
