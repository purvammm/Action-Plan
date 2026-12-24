// Wrong version w1 of P0518: Amounts in the outer loop, coins inside (generated from the reference by tools/run-java.mjs)
class Solution {
    public int change(int amount, int[] coins) {
        int[] ways = new int[amount + 1];
        ways[0] = 1;
        for (int s = 1; s <= amount; s++) {               // amounts outside
            for (int coin : coins) {                      // coins inside: any coin can be last
                if (coin <= s) ways[s] += ways[s - coin];
            }
        }
        return ways[amount];
    }
}
