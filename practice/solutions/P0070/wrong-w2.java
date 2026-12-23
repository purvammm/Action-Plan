// Wrong version w2 of P0070: A memo that is written but never read (generated from the reference by tools/run-java.mjs)
class Solution {
    private int[] memo;                              // memo[i] = ways(i) once computed; 0 = not yet

    public int climbStairs(int n) {
        memo = new int[n + 1];
        return ways(n);
    }

    // ways(i) = the number of move sequences that climb exactly i steps (i >= 1).
    // The last move comes from step i - 1 (a 1-step) or from step i - 2 (a 2-step).
    private int ways(int i) {
        if (i <= 2) {                                // the smallest inputs: ways(1) = 1, ways(2) = 2
            return i;
        }
        memo[i] = ways(i - 1) + ways(i - 2);
        return memo[i];
    }
}
