import java.util.*;

class Solution {
    public int coinChange(int[] coins, int amount) {
        int unreachable = amount + 1;                     // more coins than any real answer can need
        int[] fewest = new int[amount + 1];               // fewest[s]: fewest coins that make exactly s
        Arrays.fill(fewest, unreachable);
        fewest[0] = 0;                                    // no coins make 0
        // Invariant: when amount s is reached, fewest[t] is final for every t < s; after the coin
        // loop, fewest[s] is the best over every choice of the last coin.
        for (int s = 1; s <= amount; s++) {
            for (int coin : coins) {
                if (coin <= s && fewest[s - coin] + 1 < fewest[s]) fewest[s] = fewest[s - coin] + 1;
            }
            Map<Integer, Integer> lastCoin = new TreeMap<>(); for (int coin : coins) if (coin <= s && fewest[s - coin] < unreachable) lastCoin.put(coin, fewest[s - coin] + 1); // @trace
            Trace.row("s", s, "coin → 1 + fewest[s − coin]", lastCoin, "fewest[s]", fewest[s] == unreachable ? "unreachable" : fewest[s]); // @trace
        }
        return fewest[amount] == unreachable ? -1 : fewest[amount];
    }
}
