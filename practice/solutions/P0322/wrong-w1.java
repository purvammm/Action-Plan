// Wrong version w1 of P0322: Taking the largest coin first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int coinChange(int[] coins, int amount) {
        int[] sorted = coins.clone();
        Arrays.sort(sorted);
        int count = 0, remaining = amount;
        for (int i = sorted.length - 1; i >= 0 && remaining > 0; i--) {   // largest coin first
            count += remaining / sorted[i];               // as many of this coin as fit
            remaining %= sorted[i];
        }
        return remaining == 0 ? count : -1;
    }
}
