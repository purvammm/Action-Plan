// Wrong version w1 of P0167: Returning 0-based positions (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] twoSum(int[] numbers, int target) {
        int lo = 0, hi = numbers.length - 1;
        // Invariant: the answer pair (i, j) satisfies lo <= i < j <= hi; every pair that uses
        // an index outside [lo, hi] has been ruled out.
        while (lo < hi) {
            int sum = numbers[lo] + numbers[hi];
            if (sum == target) return new int[]{lo, hi};
            if (sum < target) lo++;          // numbers[lo] is too small even with the largest partner left
            else hi--;                       // numbers[hi] is too large even with the smallest partner left
        }
        return new int[0];                   // not reached: exactly one solution exists
    }
}
