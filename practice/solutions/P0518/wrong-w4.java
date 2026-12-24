// Wrong version w4 of P0518: Plain recursion: one more copy, or the next coin (generated from the reference by tools/run-java.mjs)
class Solution {
    public int change(int amount, int[] coins) {
        return count(coins, 0, amount);
    }

    private int count(int[] coins, int i, int remaining) {   // combinations of coins[i..] that make remaining
        if (remaining == 0) return 1;
        if (remaining < 0 || i == coins.length) return 0;
        return count(coins, i, remaining - coins[i]) + count(coins, i + 1, remaining);
    }
}
