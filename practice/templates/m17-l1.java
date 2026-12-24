import java.util.*;

// Lesson 17.1 · The backtracking template: choose, explore, un-choose.
// Every call is one node of the decision tree. On entry, path holds the choices made on the way
// from the root to this node; on return, path and every mark are exactly as they were on entry,
// so the next iteration of the caller's loop starts from the same state.
class BacktrackingTemplates {

    // COMBINATIONS: every set of k numbers from 1..n (LeetCode 77). Leaves: C(n, k).
    static List<List<Integer>> combinations(int n, int k) {
        List<List<Integer>> out = new ArrayList<>();
        choose(n, k, 1, new ArrayList<>(), out);
        return out;
    }

    // Invariant: path is increasing and every value in it is smaller than start.
    private static void choose(int n, int k, int start, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == k) {                          // what varies: when a node is an answer
            out.add(new ArrayList<>(path));              // a copy: path keeps changing
            return;
        }
        int need = k - path.size();
        for (int x = start; x <= n - need + 1; x++) {    // prune: stop when too few values are left
            path.add(x);                                 // choose
            choose(n, k, x + 1, path, out);              // explore: what varies is x + 1 (each once) or x (reuse)
            path.remove(path.size() - 1);                // un-choose: remove by position, not by value
        }
    }

    // PERMUTATIONS: every ordering of distinct values (LeetCode 46). Leaves: n!.
    static List<List<Integer>> permutations(int[] nums) {
        List<List<Integer>> out = new ArrayList<>();
        arrange(nums, new boolean[nums.length], new ArrayList<>(), out);
        return out;
    }

    // Invariant: used[i] is true exactly for the indexes whose values are in path.
    private static void arrange(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < nums.length; i++) {          // any unused value may come next
            if (used[i]) continue;
            used[i] = true;                              // choose: two changes ...
            path.add(nums[i]);
            arrange(nums, used, path, out);              // explore
            path.remove(path.size() - 1);                // ... so un-choose undoes both
            used[i] = false;
        }
    }
}
