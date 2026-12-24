import java.util.*;

// Digit DP: count the numbers in [0, n] with a property by building them digit by digit against
// n's digits. A range [lo, hi] is f(hi) - f(lo - 1).
class DigitDpTemplates {
    static final long MOD = 1_000_000_007L;

    // Numbers in [0, n] (n as a decimal string, possibly 10^4 digits long) whose digit sum is exactly
    // target, modulo MOD. ways[t] counts the loose prefixes (already below n's prefix) with digit sum t.
    // Invariant: after position pos, ways[t] counts every number below n's prefix of length pos + 1
    // with digit sum t, and tightSum is the digit sum of that prefix itself.
    static long countDigitSum(String n, int target) {
        long[] ways = new long[target + 1];                      // what varies: the extra state (sum, sum mod D, mask)
        int tightSum = 0;
        boolean tightAlive = true;
        for (int pos = 0; pos < n.length(); pos++) {
            int limit = n.charAt(pos) - '0';
            long[] next = new long[target + 1];
            for (int t = 0; t <= target; t++) {                  // loose prefixes take any digit 0..9
                if (ways[t] == 0) continue;
                for (int d = 0; d <= 9 && t + d <= target; d++) next[t + d] = (next[t + d] + ways[t]) % MOD;
            }
            if (tightAlive)                                      // the tight prefix takes a smaller digit and turns loose
                for (int d = 0; d < limit && tightSum + d <= target; d++) next[tightSum + d] = (next[tightSum + d] + 1) % MOD;
            ways = next;
            tightSum += limit;
            if (tightSum > target) tightAlive = false;           // the tight path can no longer reach target
        }
        long total = ways[target];
        if (tightAlive && tightSum == target) total = (total + 1) % MOD;   // n itself
        return total;                                            // includes 0 when target == 0
    }

    // Memoised form with the four usual parts: position, tight, started (leading zeros), extra (a mask).
    // Numbers in [0, n] with all digits different.
    static String s;
    static long[][] memo;
    static long go(int pos, int mask, boolean tight, boolean started) {
        if (pos == s.length()) return 1;
        if (!tight && started && memo[pos][mask] >= 0) return memo[pos][mask];   // only loose states repeat
        int limit = tight ? s.charAt(pos) - '0' : 9;
        long total = 0;
        for (int d = 0; d <= limit; d++) {
            boolean stillTight = tight && d == limit;
            if (!started && d == 0) total += go(pos + 1, mask, stillTight, false);
            else if ((mask & (1 << d)) == 0) total += go(pos + 1, mask | (1 << d), stillTight, true);
        }
        if (!tight && started) memo[pos][mask] = total;
        return total;
    }
    static long distinctUpTo(long n) {
        if (n < 0) return 0;
        s = Long.toString(n);
        memo = new long[s.length()][1 << 10];
        for (long[] row : memo) Arrays.fill(row, -1);
        return go(0, 0, true, false);
    }

    // A range with counts reduced modulo MOD: the difference can be negative, so floorMod it.
    static long rangeMod(long countHi, long countLoMinusOne) {
        return Math.floorMod(countHi - countLoMinusOne, MOD);
    }
}
