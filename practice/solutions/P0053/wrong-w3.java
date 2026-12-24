// Wrong version w3 of P0053: Never including a negative number (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxSubArray(int[] nums) {
        int best = Integer.MIN_VALUE, run = 0;
        for (int x : nums) {
            if (x < 0) {                                  // a negative number only makes sums smaller
                best = Math.max(best, x);
                run = 0;
            } else {
                run += x;
                best = Math.max(best, run);
            }
        }
        return best;
    }
}
