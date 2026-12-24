// Mirror of the recursion/permutations engine (src/app/widgets/recursion.js): every ordering
// by backtracking with a used[] array (LeetCode 46), as in the reference solution of P0046:
// a full path is recorded; otherwise the loop chooses each unused value, explores, then undoes
// both changes (path and used).
// Check: node tools/verify-widgets.mjs --only recursion/permutations
import java.util.*;

class Permutations {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            permute(in.ints("nums"));
        });
    }

    // @code-start
    static List<List<Integer>> permute(int[] nums) {
        enter("permute"); // @step
        List<List<Integer>> result = new ArrayList<>();
        Steps.after("Start with no choices", "nums", nums, "result", result, "stack", frames); // @step
        backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);
        Steps.before("Return every permutation", "nums", nums, "result", result, "stack", frames); // @step
        return result;
    }

    static void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> result) {
        enter("backtrack(" + path + ")"); // @step
        if (path.size() == nums.length) {
            result.add(new ArrayList<>(path));
            Steps.after("Record a full path", "used", used, "path", path, "result", result, "stack", frames); leave(); // @step
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) {
                continue;
            }
            used[i] = true;
            path.add(nums[i]);
            Steps.after("Choose", "i", i, "used", used, "path", path, "result", result, "stack", frames); // @step
            backtrack(nums, used, path, result);
            path.remove(path.size() - 1);
            used[i] = false;
            Steps.after("Un-choose", "i", i, "used", used, "path", path, "result", result, "stack", frames); // @step
        }
        leave(); // @step
    }
    // @code-end
}
