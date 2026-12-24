// Wrong version w3 of P0322: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int coinChange(int[] coins, int amount) {
        if (amount == 0) return 0;
        int best = -1;
        for (int coin : coins) {
            if (coin > amount) continue;
            int rest = coinChange(coins, amount - coin);  // the same smaller amounts, again and again
            if (rest >= 0 && (best < 0 || rest + 1 < best)) best = rest + 1;
        }
        return best;
    }
}
