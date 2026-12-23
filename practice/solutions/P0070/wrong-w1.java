// Wrong version w1 of P0070: A missing base case (generated from the reference by tools/run-java.mjs)
class Solution {
    private int[] memo;                              // memo[i] = ways(i) once computed; 0 = not yet

    public int climbStairs(int n) {
        memo = new int[n + 1];
        return ways(n);
    }

    // ways(i) = the number of move sequences that climb exactly i steps (i >= 1).
    // The last move comes from step i - 1 (a 1-step) or from step i - 2 (a 2-step).
    private int ways(int i) {
        if (i == 1) {                                // only the smallest input
            return i;
        }
        if (memo[i] != 0) {                          // solved before: reuse it, no second subtree
            return memo[i];
        }
        memo[i] = ways(i - 1) + ways(i - 2);
        return memo[i];
    }
}
