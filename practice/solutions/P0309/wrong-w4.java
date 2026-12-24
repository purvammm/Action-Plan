// Wrong version w4 of P0309: Trying every plan with plain recursion (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxProfit(int[] prices) {
        return best(prices, 0, false);
    }

    private int best(int[] p, int day, boolean holding) {
        if (day >= p.length) return 0;
        int wait = best(p, day + 1, holding);
        int act = holding ? p[day] + best(p, day + 2, false)   // sell, then a day of cooldown
                          : -p[day] + best(p, day + 1, true);  // buy
        return Math.max(wait, act);
    }
}
