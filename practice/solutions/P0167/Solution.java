class Solution {
    public int[] twoSum(int[] numbers, int target) {
        int lo = 0, hi = numbers.length - 1;
        // Invariant: the answer pair (i, j) satisfies lo <= i < j <= hi; every pair that uses
        // an index outside [lo, hi] has been ruled out.
        while (lo < hi) {
            int sum = numbers[lo] + numbers[hi];
            Trace.row("lo", lo, "hi", hi, "numbers[lo]", numbers[lo], "numbers[hi]", numbers[hi], "sum", sum, "action", sum == target ? "found" : sum < target ? "lo++" : "hi--"); // @trace
            if (sum == target) return new int[]{lo + 1, hi + 1};   // the answer is 1-based
            if (sum < target) lo++;          // numbers[lo] is too small even with the largest partner left
            else hi--;                       // numbers[hi] is too large even with the smallest partner left
        }
        return new int[0];                   // not reached: exactly one solution exists
    }
}
