// Wrong version w2 of P0167: Moving the pointer on the wrong side (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] twoSum(int[] numbers, int target) {
        int lo = 0, hi = numbers.length - 1;
        // Invariant: the answer pair (i, j) satisfies lo <= i < j <= hi; every pair that uses
        // an index outside [lo, hi] has been ruled out.
        while (lo < hi) {
            int sum = numbers[lo] + numbers[hi];
            if (sum == target) return new int[]{lo + 1, hi + 1};   // the answer is 1-based
            if (sum < target) hi--;
            else lo++;
        }
        return new int[0];                   // not reached: exactly one solution exists
    }
}
