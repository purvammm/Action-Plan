class Hooks {
    // Any longest palindromic substring is accepted. The answer must occur in s, read the same
    // in both directions, and be as long as the expected answer. expected is the reference's
    // answer as JSON, or null for performance tests: then the longest length is computed here.
    static boolean check(Object[] args, Object actual, Object expected) throws Exception {
        String s = asStr(args[0]);
        if (!(actual instanceof String got)) return false;
        int want = expected == null ? longestLength(s) : asStr(expected).length();
        if (got.length() != want || !s.contains(got)) return false;
        for (int i = 0, j = got.length() - 1; i < j; i++, j--) if (got.charAt(i) != got.charAt(j)) return false;
        return true;
    }

    // Expands around all 2n - 1 centres (letters and gaps): O(n^2) in the worst case.
    static int longestLength(String s) {
        int best = 0;
        for (int c = 0; c < 2 * s.length() - 1; c++) {
            int lo = c / 2, hi = lo + c % 2;
            while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) { lo--; hi++; }
            best = Math.max(best, hi - lo - 1);
        }
        return best;
    }
}
