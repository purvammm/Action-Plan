import java.util.*;

// Rail Saathi issues seat codes from lo to hi and wants to know how many have no repeated digit.
// Digit DP: build a number digit by digit, left to right, against n's digits.
//   tight:   the digits so far equal n's prefix, so the next digit may not exceed n's digit;
//   started: a non-zero digit has been placed (leading zeros are not digits of the number);
//   mask:    the digits used so far, as bits (lesson 23.5).
// Only the "loose" states repeat, so only they are memoised: (pos, mask) for started, loose numbers.
public class UniqueDigits {
    static String s;
    static long[][] memo;

    static long go(int pos, int mask, boolean tight, boolean started) {
        if (pos == s.length()) return 1;                         // one complete number (0 if never started)
        if (!tight && started && memo[pos][mask] >= 0) return memo[pos][mask];
        int limit = tight ? s.charAt(pos) - '0' : 9;
        long total = 0;
        for (int d = 0; d <= limit; d++) {
            boolean stillTight = tight && d == limit;
            if (!started && d == 0) total += go(pos + 1, mask, stillTight, false);   // still a leading zero
            else if ((mask & (1 << d)) == 0) total += go(pos + 1, mask | (1 << d), stillTight, true);
        }
        if (!tight && started) memo[pos][mask] = total;
        return total;
    }

    static long upTo(long n) {                                   // numbers in [0, n] with distinct digits
        if (n < 0) return 0;
        s = Long.toString(n);
        memo = new long[s.length()][1 << 10];
        for (long[] row : memo) Arrays.fill(row, -1);
        return go(0, 0, true, false);
    }

    static long range(long lo, long hi) { return upTo(hi) - upTo(lo - 1); }   // f(hi) - f(lo - 1)

    static boolean distinct(long x) {
        int seen = 0;
        for (char c : Long.toString(x).toCharArray()) { int b = 1 << (c - '0'); if ((seen & b) != 0) return false; seen |= b; }
        return true;
    }

    public static void main(String[] args) {
        System.out.println("1 to 100: " + range(1, 100));
        Random rnd = new Random(902);
        int agree = 0;
        for (int t = 0; t < 300; t++) {
            long lo = 1 + rnd.nextInt(200_000), hi = lo + rnd.nextInt(200_000);
            long brute = 0;
            for (long x = lo; x <= hi; x++) if (distinct(x)) brute++;
            if (brute == range(lo, hi)) agree++;
        }
        System.out.println("random ranges: " + agree + " of 300 match counting one by one");
        System.out.println("1 to 10^18: " + range(1, 1_000_000_000_000_000_000L));
    }
}
