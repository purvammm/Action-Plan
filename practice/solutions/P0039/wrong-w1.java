// Wrong version w1 of P0039: Moving on to i + 1, so nothing is reused (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> combinationSum(int[] candidates, int target) {
        int[] sorted = candidates.clone();
        Arrays.sort(sorted);                                   // lets the loop stop at the first candidate that is too large
        List<List<Integer>> result = new ArrayList<>();
        backtrack(sorted, 0, target, new ArrayList<>(), result);
        return result;
    }

    // Invariant: path holds the chosen candidates in non-decreasing index order (repeats allowed),
    // remaining = target - sum(path) >= 0, and only candidates from index start on may follow.
    private void backtrack(int[] c, int start, int remaining, List<Integer> path, List<List<Integer>> result) {
        if (remaining == 0) {                                  // the path sums to the target
            result.add(new ArrayList<>(path));
            return;
        }
        for (int i = start; i < c.length; i++) {
            if (c[i] > remaining) break;                       // sorted: every later candidate is too large too
            path.add(c[i]);                                    // choose c[i]
            backtrack(c, i + 1, remaining - c[i], path, result);   // each candidate at most once
            path.remove(path.size() - 1);                      // un-choose
        }
    }
}
