// Mirror of the recursion/fib engine (src/app/widgets/recursion.js): Fibonacci by plain
// recursion, with the memo toggle (useMemo) that turns repeated calls into memo look-ups.
// The hidden frames list is the call stack: enter() and leave() run on @step lines only.
// Check: node tools/verify-widgets.mjs --only recursion/fib
import java.util.*;

class Fib {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            fibonacci(in.integer("n"), in.bool("memo"));
        });
    }

    // @code-start
    static int fibonacci(int n, boolean useMemo) {
        enter("fibonacci(" + n + ")"); // @step
        int[] memo = null;
        if (!useMemo) Steps.after("Set up the memo", "n", n, "useMemo", useMemo, "memo", memo, "stack", frames); // @step
        if (useMemo) {
            memo = new int[n + 1];
            Arrays.fill(memo, -1);
            Steps.after("Set up the memo", "n", n, "useMemo", useMemo, "memo", memo, "stack", frames); // @step
        }
        return fib(n, memo);
    }

    static int fib(int n, int[] memo) {
        enter("fib(" + n + ")"); Steps.after("Make the call", "n", n, "memo", memo, "stack", frames); // @step
        if (n <= 1) {
            Steps.before("Return a base case", "n", n, "memo", memo, "returns", n, "stack", frames); leave(); // @step
            return n;
        }
        if (memo != null && memo[n] != -1) {
            Steps.before("Reuse the memo", "n", n, "memo", memo, "returns", memo[n], "stack", frames); leave(); // @step
            return memo[n];
        }
        int a = fib(n - 1, memo);
        Steps.after("Collect the results", "n", n, "memo", memo, "a", a, "stack", frames); // @step
        int b = fib(n - 2, memo);
        Steps.after("Collect the results", "n", n, "memo", memo, "a", a, "b", b, "stack", frames); // @step
        if (memo != null) {
            memo[n] = a + b;
        }
        Steps.before("Return a + b", "n", n, "memo", memo, "a", a, "b", b, "returns", a + b, "stack", frames); leave(); // @step
        return a + b;
    }
    // @code-end
}
