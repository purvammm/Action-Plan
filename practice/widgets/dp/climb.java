// Mirror of the dp/climb engine (src/app/widgets/dp.js): climbing stairs (LeetCode 70) as a
// table, ways[i] = ways[i - 1] + ways[i - 2] with ways[0] = ways[1] = 1, then the space-reduced
// version with two variables. main checks that both methods return the same number.
// Check: node tools/verify-widgets.mjs --only dp/climb
class Climb {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int n = in.integer("n");
            int table = climbStairs(n);
            int two = climbStairsTwoVariables(n);
            if (table != two) throw new IllegalStateException("two variables give " + two + ", the table " + table);
        });
    }

    // @code-start
    static int climbStairs(int n) {
        Steps.before("Read the input", "n", n); // @step
        int[] ways = new int[n + 1];
        Steps.after("Name the state", "n", n, "ways", ways); // @step
        ways[0] = 1;
        Steps.after("Set the base cases", "n", n, "ways", ways); // @step
        ways[1] = 1;
        Steps.after("Set the base cases", "n", n, "ways", ways); // @step
        for (int i = 2; i <= n; i++) {
            ways[i] = ways[i - 1] + ways[i - 2];
            Steps.after("Fill the table", "i", i, "ways", ways); // @step
        }
        Steps.before("Return the answer", "n", n, "ways", ways); // @step
        return ways[n];
    }

    static int climbStairsTwoVariables(int n) {
        int prev = 1;
        int cur = 1;
        for (int i = 2; i <= n; i++) {
            int next = prev + cur;
            prev = cur;
            cur = next;
        }
        Steps.before("Keep only two values", "prev", prev, "cur", cur); // @step
        return cur;
    }
    // @code-end
}
