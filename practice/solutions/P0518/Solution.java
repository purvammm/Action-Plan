class Solution {
    public int change(int amount, int[] coins) {
        int[] ways = new int[amount + 1];                 // ways[s]: combinations of the coins so far that make s
        ways[0] = 1;                                      // one way to make 0: take no coins
        // Invariant: after a coin is processed, ways[s] counts the multisets of the coins processed so far
        // (each any number of times, order ignored) that add up to s.
        for (int coin : coins) {
            for (int s = coin; s <= amount; s++) {
                ways[s] += ways[s - coin];                // upwards: ways[s - coin] may already use this coin
            }
            Trace.row("coin", coin, "ways[0..amount]", ways.clone()); // @trace
        }
        return ways[amount];
    }
}
