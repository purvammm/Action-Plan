class Solution {
    public int atMostNGivenDigitSet(String[] digits, int n) {
        String s = String.valueOf(n);
        int k = s.length(), d = digits.length;
        long[] power = new long[k + 1];                          // power[r] = d^r: ways to fill r free positions
        power[0] = 1;
        for (int r = 1; r <= k; r++) power[r] = power[r - 1] * d;
        long count = 0;
        for (int len = 1; len < k; len++) count += power[len];   // every shorter number is below n
        Trace.row("position", "shorter numbers", "digit of n", "", "smaller digits in the set", "", "added", count, "count", count); // @trace
        // Invariant: before position i, the prefix of length i equals n's prefix (the "tight" state),
        // and count holds every number below n that left the tight state earlier or is shorter than n.
        for (int i = 0; i < k; i++) {
            char limit = s.charAt(i);
            int smaller = 0;
            boolean inSet = false;
            for (String digit : digits) {
                char c = digit.charAt(0);
                if (c < limit) smaller++;
                else if (c == limit) inSet = true;
            }
            count += smaller * power[k - 1 - i];                 // a smaller digit here, anything after it
            Trace.row("position", i, "digit of n", limit, "smaller digits in the set", smaller, "added", smaller * power[k - 1 - i], "count", count + (inSet ? "" : " (stop: " + limit + " is not in the set)")); // @trace
            if (!inSet) return (int) count;                      // n's digit cannot be copied: stop
        }
        return (int) (count + 1);                                // n itself uses only digits from the set
    }
}
