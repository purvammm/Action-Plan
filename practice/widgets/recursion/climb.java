// Mirror of the recursion/climb engine (src/app/widgets/recursion.js): the number of ways to
// climb n stairs with steps of 1 or 2 (LeetCode 70), as in the reference solution of P0070:
// ways(i) = ways(i - 1) + ways(i - 2), base cases ways(1) = 1 and ways(2) = 2, memo[i] = 0
// meaning "not computed yet". The memo toggle (useMemo) decides whether memo exists at all.
// Check: node tools/verify-widgets.mjs --only recursion/climb
import java.util.*;

class Climb {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            climbStairs(in.integer("n"), in.bool("memo"));
        });
    }

    // @code-start
    static int climbStairs(int n, boolean useMemo) {
        enter("climbStairs(" + n + ")"); // @step
        int[] memo = useMemo ? new int[n + 1] : null;
        Steps.after("Set up the memo", "n", n, "useMemo", useMemo, "memo", memo, "stack", frames); // @step
        return ways(n, memo);
    }

    static int ways(int i, int[] memo) {
        enter("ways(" + i + ")"); Steps.after("Make the call", "i", i, "memo", memo, "stack", frames); // @step
        if (i <= 2) {
            Steps.before("Return a base case", "i", i, "memo", memo, "returns", i, "stack", frames); leave(); // @step
            return i;
        }
        if (memo != null && memo[i] != 0) {
            Steps.before("Reuse the memo", "i", i, "memo", memo, "returns", memo[i], "stack", frames); leave(); // @step
            return memo[i];
        }
        int oneStep = ways(i - 1, memo);
        Steps.after("Collect the results", "i", i, "memo", memo, "oneStep", oneStep, "stack", frames); // @step
        int twoSteps = ways(i - 2, memo);
        Steps.after("Collect the results", "i", i, "memo", memo, "oneStep", oneStep, "twoSteps", twoSteps, "stack", frames); // @step
        if (memo != null) {
            memo[i] = oneStep + twoSteps;
        }
        Steps.before("Return the sum", "i", i, "memo", memo, "oneStep", oneStep, "twoSteps", twoSteps, "returns", oneStep + twoSteps, "stack", frames); leave(); // @step
        return oneStep + twoSteps;
    }
    // @code-end
}
