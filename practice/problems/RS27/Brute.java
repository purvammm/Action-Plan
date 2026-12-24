class Brute {
    // The largest set of valid pairs, by trying every partner for the lowest free member, with a memo
    // over the set of members still free. O(2^n * n): small inputs only.
    public int maxCrewPairs(int[] experience, int minTotal) {
        int n = experience.length;
        int[] memo = new int[1 << n];
        Arrays.fill(memo, -1);
        return best(experience, minTotal, (1 << n) - 1, memo);
    }

    private int best(int[] a, long minTotal, int free, int[] memo) {
        if (free == 0) return 0;
        if (memo[free] >= 0) return memo[free];
        int i = Integer.numberOfTrailingZeros(free), rest = free & ~(1 << i);
        int most = best(a, minTotal, rest, memo);                 // member i works no night shift
        for (int j = 0; j < a.length; j++)
            if ((rest >> j & 1) == 1 && (long) a[i] + a[j] >= minTotal)
                most = Math.max(most, 1 + best(a, minTotal, rest & ~(1 << j), memo));
        return memo[free] = most;
    }
}
