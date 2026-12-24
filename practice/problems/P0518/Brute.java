class Brute {
    // Tries every number of copies of every coin and counts the choices that hit the amount exactly.
    // Each combination is one vector of copy counts, so nothing is counted twice. Exponential.
    public int change(int amount, int[] coins) {
        return (int) count(coins, 0, amount);
    }

    private long count(int[] coins, int i, int remaining) {
        if (i == coins.length) return remaining == 0 ? 1 : 0;
        long total = 0;
        for (int copies = 0; copies * coins[i] <= remaining; copies++) total += count(coins, i + 1, remaining - copies * coins[i]);
        return total;
    }
}
