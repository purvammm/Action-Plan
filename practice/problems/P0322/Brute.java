class Brute {
    // Tries every number of copies of every coin and keeps the fewest coins that hit the amount
    // exactly. Exponential in the number of coins: fine for the small tests and the stress test.
    public int coinChange(int[] coins, int amount) {
        long best = fewest(coins, 0, amount);
        return best == Long.MAX_VALUE ? -1 : (int) best;
    }

    private long fewest(int[] coins, int i, int remaining) {
        if (remaining == 0) return 0;
        if (i == coins.length) return Long.MAX_VALUE;
        long best = Long.MAX_VALUE;
        for (long copies = 0; copies * coins[i] <= remaining; copies++) {
            long rest = fewest(coins, i + 1, (int) (remaining - copies * coins[i]));
            if (rest != Long.MAX_VALUE) best = Math.min(best, copies + rest);
        }
        return best;
    }
}
