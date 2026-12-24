class Solution {
    public boolean predictTheWinner(int[] nums) {
        int n = nums.length;
        // diff[i][j]: the largest lead (own points minus the opponent's) that the player about to move
        // can force when only nums[i..j] is left.
        int[][] diff = new int[n][n];
        // Invariant: when row i is filled, every row below it (the shorter rows that start later) is final.
        for (int i = n - 1; i >= 0; i--) {
            diff[i][i] = nums[i];                                  // one number left: take it
            Trace.row("left", java.util.Arrays.toString(java.util.Arrays.copyOfRange(nums, i, i + 1)), "take left", "", "take right", "", "diff[i][j]", diff[i][i]); // @trace
            for (int j = i + 1; j < n; j++) {
                diff[i][j] = Math.max(nums[i] - diff[i + 1][j],     // take the left end; the opponent then leads by diff[i + 1][j]
                                      nums[j] - diff[i][j - 1]);    // take the right end
                String below = diff[i + 1][j] < 0 ? "(" + diff[i + 1][j] + ")" : "" + diff[i + 1][j], before = diff[i][j - 1] < 0 ? "(" + diff[i][j - 1] + ")" : "" + diff[i][j - 1]; // @trace
                Trace.row("left", java.util.Arrays.toString(java.util.Arrays.copyOfRange(nums, i, j + 1)), "take left", nums[i] + " − " + below + " = " + (nums[i] - diff[i + 1][j]), "take right", nums[j] + " − " + before + " = " + (nums[j] - diff[i][j - 1]), "diff[i][j]", diff[i][j]); // @trace
            }
        }
        return diff[0][n - 1] >= 0;                                // a tie counts as a win for player 1
    }
}
