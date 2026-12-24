import java.util.*;

// States that describe "where you are now": a run that ends here, or a situation at the end of a day.
// Each step computes every new state from the previous step's states only.
class StateMachineTemplates {
    // Kadane. Invariant: after index i, cur = the best sum of a subarray that ends exactly at i,
    // and best = the best sum of any subarray inside nums[0..i]. The answer is best, not cur.
    static long maxSubarray(int[] nums) {
        long cur = nums[0], best = nums[0];               // start from nums[0], not 0: all values may be negative
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);       // start afresh here, or extend the run ending at i - 1
            best = Math.max(best, cur);
        }
        return best;
    }

    // Circular array: the best wrapping subarray is the total minus the worst non-wrapping one.
    static long maxCircular(int[] nums) {
        long cur = nums[0], best = nums[0], low = nums[0], worst = nums[0], total = nums[0];
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);
            best = Math.max(best, cur);
            low = Math.min(nums[i], low + nums[i]);
            worst = Math.min(worst, low);
            total += nums[i];
        }
        return best < 0 ? best : Math.max(best, total - worst);   // all negative: total - worst would be empty
    }

    // Two states ending here for products: a negative factor turns the smallest into the largest.
    static long maxProduct(int[] nums) {
        long hi = nums[0], lo = nums[0], best = nums[0];
        for (int i = 1; i < nums.length; i++) {
            long x = nums[i], a = hi * x, b = lo * x;
            hi = Math.max(x, Math.max(a, b));             // both from the old hi and lo
            lo = Math.min(x, Math.min(a, b));
            best = Math.max(best, hi);
        }
        return best;
    }

    // Stocks, any number of trades with a fee per sale (fee = 0 for no fee).
    // Invariant: after day i, hold / free = the best cash of a plan for days 0..i that ends the day
    // owning one share / owning none.
    static long stockWithFee(int[] prices, int fee) {
        long hold = -prices[0], free = 0;
        for (int i = 1; i < prices.length; i++) {
            long newHold = Math.max(hold, free - prices[i]);          // keep, or buy
            long newFree = Math.max(free, hold + prices[i] - fee);    // rest, or sell
            hold = newHold;
            free = newFree;
        }
        return free;                                                  // ending with a share never helps
    }

    // Stocks with a one-day cooldown after each sale: three situations at the end of a day.
    static long stockWithCooldown(int[] prices) {
        long hold = -prices[0], sold = Long.MIN_VALUE / 2, rest = 0;  // no sale is possible on day 0
        for (int i = 1; i < prices.length; i++) {
            long newHold = Math.max(hold, rest - prices[i]);          // buy only from rest
            long newSold = hold + prices[i];
            long newRest = Math.max(rest, sold);
            hold = newHold; sold = newSold; rest = newRest;
        }
        return Math.max(sold, rest);
    }

    // Stocks with at most k trades: buy[j] / sell[j] = the best cash after the j-th buy / the j-th sale.
    static long stockAtMostK(int[] prices, int k) {
        int n = prices.length;
        if (2L * k >= n) return stockWithFee(prices, 0);              // the limit never binds
        long[] buy = new long[k + 1], sell = new long[k + 1];
        Arrays.fill(buy, Long.MIN_VALUE / 2);
        for (int p : prices)
            for (int j = k; j >= 1; j--) {                            // downwards: reads are still yesterday's
                sell[j] = Math.max(sell[j], buy[j] + p);
                buy[j] = Math.max(buy[j], sell[j - 1] - p);
            }
        return sell[k];
    }
}
