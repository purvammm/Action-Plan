// Wrong version w1 of P0053: Starting from zero, as if the empty subarray counted (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxSubArray(int[] nums) {
        int endingHere = 0, best = 0;                      // the empty subarray as a start
        for (int x : nums) {
            endingHere = Math.max(0, endingHere + x);      // drop a negative running sum
            best = Math.max(best, endingHere);
        }
        return best;
    }
}
