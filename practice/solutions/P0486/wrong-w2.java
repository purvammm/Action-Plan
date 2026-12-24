// Wrong version w2 of P0486: Adding the opponent's lead instead of subtracting it (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean predictTheWinner(int[] nums) {
        int n = nums.length;
        // diff[i][j]: the largest lead (own points minus the opponent's) that the player about to move
        // can force when only nums[i..j] is left.
        int[][] diff = new int[n][n];
        // Invariant: when row i is filled, every row below it (the shorter rows that start later) is final.
        for (int i = n - 1; i >= 0; i--) {
            diff[i][i] = nums[i];                                  // one number left: take it
            for (int j = i + 1; j < n; j++) {
                diff[i][j] = Math.max(nums[i] + diff[i + 1][j],     // treats the rest as ours too
                                      nums[j] + diff[i][j - 1]);
            }
        }
        return diff[0][n - 1] >= 0;                                // a tie counts as a win for player 1
    }
}
