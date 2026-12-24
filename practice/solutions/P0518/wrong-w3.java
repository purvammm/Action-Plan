// Wrong version w3 of P0518: Returning 0 for the amount 0 (generated from the reference by tools/run-java.mjs)
class Solution {
    public int change(int amount, int[] coins) {
        int[] ways = new int[amount + 1];                 // ways[s]: combinations of the coins so far that make s
        if (amount == 0) return 0;                        // "nothing to pay, so no ways"
        ways[0] = 1;
        // Invariant: after a coin is processed, ways[s] counts the multisets of the coins processed so far
        // (each any number of times, order ignored) that add up to s.
        for (int coin : coins) {
            for (int s = coin; s <= amount; s++) {
                ways[s] += ways[s - coin];                // upwards: ways[s - coin] may already use this coin
            }
        }
        return ways[amount];
    }
}
