class Solution {
    private int[] memo;                              // memo[i] = ways(i) once computed; 0 = not yet
    private int depth; // @trace

    public int climbStairs(int n) {
        memo = new int[n + 1];
        return ways(n);
    }

    // ways(i) = the number of move sequences that climb exactly i steps (i >= 1).
    // The last move comes from step i - 1 (a 1-step) or from step i - 2 (a 2-step).
    private int ways(int i) {
        depth++; // @trace
        if (i <= 2) {                                // the smallest inputs: ways(1) = 1, ways(2) = 2
            Trace.row("call", "ways(" + i + ")", "stack depth", depth--, "how", "base case", "returns", i, "memo", memo.clone()); // @trace
            return i;
        }
        if (memo[i] != 0) {                          // solved before: reuse it, no second subtree
            Trace.row("call", "ways(" + i + ")", "stack depth", depth--, "how", "memo", "returns", memo[i], "memo", memo.clone()); // @trace
            return memo[i];
        }
        memo[i] = ways(i - 1) + ways(i - 2);
        Trace.row("call", "ways(" + i + ")", "stack depth", depth--, "how", "ways(" + (i - 1) + ") + ways(" + (i - 2) + ")", "returns", memo[i], "memo", memo.clone()); // @trace
        return memo[i];
    }
}
