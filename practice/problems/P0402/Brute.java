class Brute {
    // Try every way to keep n - k digits (every bitmask with that many ones), read each choice as
    // a long and keep the smallest. Only for n <= 18, so that every choice fits in a long.
    public String removeKdigits(String num, int k) {
        int n = num.length();
        long best = Long.MAX_VALUE;
        for (int mask = 0; mask < (1 << n); mask++) {
            if (Integer.bitCount(mask) != n - k) continue;
            long value = 0;
            for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) value = value * 10 + (num.charAt(i) - '0');
            best = Math.min(best, value);
        }
        return String.valueOf(best);      // keeping no digits gives 0
    }
}
