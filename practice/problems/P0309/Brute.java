class Brute {
    // Tries every plan day by day: with no share you may buy or wait; with a share you may sell
    // (which skips the next day) or wait. Exponential, for short price lists only.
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
