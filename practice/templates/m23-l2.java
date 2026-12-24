// Harder string DP: the same prefix-pair table with new cell meanings, and a table over the
// pieces s[i..j] of one string.
class HarderStringDpTemplates {
    // Counting: dp[i][j] = the number of ways to pick t[0..j) as a subsequence of s[0..i).
    // Invariant (row by row): row i - 1 is final when row i is computed.
    static long numDistinct(String s, String t) {
        int n = s.length(), m = t.length();
        long[][] dp = new long[n + 1][m + 1];                    // what varies: long, or a modulus
        for (int i = 0; i <= n; i++) dp[i][0] = 1;               // the empty word is picked one way
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                dp[i][j] = dp[i - 1][j];                         // s[i - 1] unused
                if (s.charAt(i - 1) == t.charAt(j - 1)) dp[i][j] += dp[i - 1][j - 1];   // or used: ways add up
            }
        return dp[n][m];
    }

    // Yes or no: ok[i][j] = the first i + j letters of c interleave a[0..i) and b[0..j).
    static boolean isInterleave(String a, String b, String c) {
        int n = a.length(), m = b.length();
        if (n + m != c.length()) return false;
        boolean[][] ok = new boolean[n + 1][m + 1];
        ok[0][0] = true;
        for (int i = 0; i <= n; i++)
            for (int j = 0; j <= m; j++) {
                if (i > 0 && ok[i - 1][j] && a.charAt(i - 1) == c.charAt(i + j - 1)) ok[i][j] = true;   // c's last from a
                if (j > 0 && ok[i][j - 1] && b.charAt(j - 1) == c.charAt(i + j - 1)) ok[i][j] = true;   // or from b
            }
        return ok[n][m];
    }

    // Wildcards: dp[i][j] = s[0..i) matches p[0..j). '?' is one letter, '*' any run, possibly empty.
    static boolean wildcardMatch(String s, String p) {
        int n = s.length(), m = p.length();
        boolean[][] dp = new boolean[n + 1][m + 1];
        dp[0][0] = true;
        for (int j = 1; j <= m; j++) dp[0][j] = dp[0][j - 1] && p.charAt(j - 1) == '*';
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                char c = p.charAt(j - 1);
                if (c == '*') dp[i][j] = dp[i][j - 1] || dp[i - 1][j];   // empty (left), or one more letter (up)
                else dp[i][j] = (c == '?' || c == s.charAt(i - 1)) && dp[i - 1][j - 1];
            }
        return dp[n][m];
    }

    // Regular expressions: '.' is one letter, "x*" is zero or more copies of x. Read p by elements.
    static boolean regexMatch(String s, String p) {
        int n = s.length(), m = p.length();
        boolean[][] dp = new boolean[n + 1][m + 1];
        dp[0][0] = true;
        for (int j = 2; j <= m; j++) dp[0][j] = p.charAt(j - 1) == '*' && dp[0][j - 2];     // "a*b*" matches ""
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                char c = p.charAt(j - 1);
                if (c == '*') dp[i][j] = dp[i][j - 2]                                     // no copy: skip "x*"
                        || (one(s.charAt(i - 1), p.charAt(j - 2)) && dp[i - 1][j]);      // one more copy
                else dp[i][j] = one(s.charAt(i - 1), c) && dp[i - 1][j - 1];
            }
        return dp[n][m];
    }

    static boolean one(char letter, char pc) { return pc == '.' || pc == letter; }

    // One string, two ends: pal[i][j] = s[i..j] is a palindrome. A cell reads the piece inside it,
    // so pieces are filled from short to long (or with i running from n - 1 down to 0).
    static boolean[][] palindromeTable(String s) {
        int n = s.length();
        boolean[][] pal = new boolean[n][n];
        for (int len = 1; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                pal[i][j] = s.charAt(i) == s.charAt(j) && (len <= 2 || pal[i + 1][j - 1]);
            }
        return pal;
    }
}
