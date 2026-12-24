import java.util.*;

public class StateMachines {
    // Kadane: cur = the best sum of a stretch of days that ends exactly today; best = the best so far.
    // start marks where the stretch ending today begins, so the best stretch can be reported.
    static int[] bestStretch(int[] x) {
        int cur = x[0], best = x[0], start = 0, bestFrom = 0, bestTo = 0;
        for (int i = 1; i < x.length; i++) {
            if (cur + x[i] < x[i]) {                      // the stretch ending yesterday only hurts: start afresh
                cur = x[i];
                start = i;
            } else cur += x[i];                           // extend yesterday's stretch
            if (cur > best) { best = cur; bestFrom = start; bestTo = i; }
        }
        return new int[] {best, bestFrom, bestTo};
    }

    static int worstStretch(int[] x) {                    // the same machine with min
        int cur = x[0], worst = x[0];
        for (int i = 1; i < x.length; i++) {
            cur = Math.min(x[i], cur + x[i]);
            worst = Math.min(worst, cur);
        }
        return worst;
    }

    // Two states ending here: the largest and the smallest product, because a negative factor swaps them.
    static long bestProduct(int[] x) {
        long hi = x[0], lo = x[0], best = x[0];
        for (int i = 1; i < x.length; i++) {
            long a = x[i], p = hi * a, q = lo * a;
            hi = Math.max(a, Math.max(p, q));             // both new values come from the old hi and lo
            lo = Math.min(a, Math.min(p, q));
            best = Math.max(best, hi);
        }
        return best;
    }

    // Stock machines: hold = best cash of a plan that ends the day owning one contract,
    // free = best cash of a plan that ends the day owning none.
    static int oneTrade(int[] p) {
        int hold = -p[0], free = 0;
        for (int i = 1; i < p.length; i++) {
            int newHold = Math.max(hold, -p[i]);          // the only buy starts from zero cash
            int newFree = Math.max(free, hold + p[i]);
            hold = newHold; free = newFree;
        }
        return free;
    }

    static int manyTrades(int[] p, int fee) {
        int hold = -p[0], free = 0;
        for (int i = 1; i < p.length; i++) {
            int newHold = Math.max(hold, free - p[i]);    // keep, or buy today
            int newFree = Math.max(free, hold + p[i] - fee);   // rest, or sell today and pay the fee
            hold = newHold; free = newFree;
        }
        return free;
    }

    static int withCooldown(int[] p) {
        int hold = -p[0], sold = Integer.MIN_VALUE, rest = 0;   // nobody can have sold on day 0
        for (int i = 1; i < p.length; i++) {
            int newHold = Math.max(hold, rest - p[i]);    // buy only from rest, never the day after a sale
            int newSold = hold + p[i];
            int newRest = Math.max(rest, sold);
            hold = newHold; sold = newSold; rest = newRest;
        }
        return Math.max(sold, rest);
    }

    static int atMostTrades(int[] p, int k) {
        int[] buy = new int[k + 1], sell = new int[k + 1];      // after the j-th buy / the j-th sell
        Arrays.fill(buy, Integer.MIN_VALUE / 2);
        for (int price : p)
            for (int j = k; j >= 1; j--) {                // downwards: buy[j] and sell[j - 1] are still yesterday's
                sell[j] = Math.max(sell[j], buy[j] + price);
                buy[j] = Math.max(buy[j], sell[j - 1] - price);
            }
        return sell[k];
    }

    public static void main(String[] args) {
        int[] earnings = {3, -5, 4, -1, 2, 6, -9, 4, 3, -2};   // a route's net earnings per day, in Rs thousand
        int[] b = bestStretch(earnings);
        System.out.println("earnings = " + Arrays.toString(earnings));
        System.out.println("best stretch: days " + b[1] + ".." + b[2] + ", total " + b[0]);
        int total = Arrays.stream(earnings).sum(), worst = worstStretch(earnings);
        System.out.println("as a weekly loop: max(" + b[0] + ", total " + total + " - worst " + worst + ") = " + Math.max(b[0], total - worst));
        int[] factors = {2, -3, -2, 4, 0, -1, 5};
        System.out.println("largest product of " + Arrays.toString(factors) + ": " + bestProduct(factors));

        int[] prices = {7, 1, 5, 3, 6, 4, 8, 2, 9};
        System.out.println("contract prices = " + Arrays.toString(prices));
        System.out.println("one trade:          " + oneTrade(prices));
        System.out.println("any number:         " + manyTrades(prices, 0));
        System.out.println("fee 2 per trade:    " + manyTrades(prices, 2));
        System.out.println("one-day cooldown:   " + withCooldown(prices));
        System.out.println("at most 2 trades:   " + atMostTrades(prices, 2));
    }
}
