class Brute {
    // The whole game tree on scores, without a table: the player to move collects the interval's sum
    // minus the most the opponent can collect from what is left. 2^n calls: fine for n ≤ 20.
    public boolean predictTheWinner(int[] nums) {
        long total = 0;
        for (int x : nums) total += x;
        long first = best(nums, 0, nums.length - 1, total);
        return 2 * first >= total;
    }

    private long best(int[] a, int i, int j, long sum) {          // the most the mover collects from a[i..j]
        if (i == j) return a[i];
        return sum - Math.min(best(a, i + 1, j, sum - a[i]), best(a, i, j - 1, sum - a[j]));
    }
}
