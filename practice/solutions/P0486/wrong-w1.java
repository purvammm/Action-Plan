// Wrong version w1 of P0486: Simulating two greedy players (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean predictTheWinner(int[] nums) {
        int lo = 0, hi = nums.length - 1, turn = 0;
        int[] score = new int[2];
        while (lo <= hi) {                                    // each player takes the larger end
            if (nums[lo] >= nums[hi]) score[turn] += nums[lo++];
            else score[turn] += nums[hi--];
            turn ^= 1;
        }
        return score[0] >= score[1];
    }
}
