// Mirror of the recursion/subsets engine (src/app/widgets/recursion.js): every subset by
// backtracking (LeetCode 78), as in the reference solution of P0078: each call is one node of
// the decision tree and records its path; the loop chooses nums[i], explores the subsets that
// continue after i, then un-chooses it.
// Check: node tools/verify-widgets.mjs --only recursion/subsets
import java.util.*;

class Subsets {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            subsets(in.ints("nums"));
        });
    }

    // @code-start
    static List<List<Integer>> subsets(int[] nums) {
        enter("subsets"); // @step
        List<List<Integer>> result = new ArrayList<>();
        Steps.after("Start with no choices", "nums", nums, "result", result, "stack", frames); // @step
        backtrack(nums, 0, new ArrayList<>(), result);
        Steps.before("Return every subset", "nums", nums, "result", result, "stack", frames); // @step
        return result;
    }

    static void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> result) {
        enter("backtrack(" + start + ", " + path + ")"); // @step
        result.add(new ArrayList<>(path));
        Steps.after("Record the path", "start", start, "path", path, "result", result, "stack", frames); // @step
        for (int i = start; i < nums.length; i++) {
            path.add(nums[i]);
            Steps.after("Choose", "start", start, "i", i, "path", path, "result", result, "stack", frames); // @step
            backtrack(nums, i + 1, path, result);
            path.remove(path.size() - 1);
            Steps.after("Un-choose", "start", start, "i", i, "path", path, "result", result, "stack", frames); // @step
        }
        leave(); // @step
    }
    // @code-end
}
