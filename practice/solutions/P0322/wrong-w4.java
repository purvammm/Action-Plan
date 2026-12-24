// Wrong version w4 of P0322: Returning the sentinel instead of −1 (generated from the reference by tools/run-java.mjs)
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
        }
        return fewest[amount];                            // amount + 1 when no combination exists
    }
}
