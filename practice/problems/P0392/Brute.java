class Brute {
    // The definition as a table: can[a][b] says whether s[0..a) is a subsequence of t[0..b).
    // O(|s| * |t|) time and space, slower than the greedy scan but obviously correct.
    public boolean isSubsequence(String s, String t) {
        int n = s.length(), m = t.length();
        boolean[][] can = new boolean[n + 1][m + 1];
        for (int b = 0; b <= m; b++) can[0][b] = true;           // the empty string fits anywhere
        for (int a = 1; a <= n; a++)
            for (int b = 1; b <= m; b++)
                can[a][b] = can[a][b - 1] || (s.charAt(a - 1) == t.charAt(b - 1) && can[a - 1][b - 1]);
        return can[n][m];
    }
}
