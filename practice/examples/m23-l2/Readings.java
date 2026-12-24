// Two more meanings for the same two-string table: a count of ways, and a yes-or-no question.
public class Readings {
    // dp[i][j] = the number of ways to pick t[0..j) as a subsequence of s[0..i).
    static long countWays(String s, String t) {
        int n = s.length(), m = t.length();
        long[][] dp = new long[n + 1][m + 1];                    // long: counts grow fast
        for (int i = 0; i <= n; i++) dp[i][0] = 1;               // the empty word: one way, pick nothing
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++) {
                dp[i][j] = dp[i - 1][j];                         // s[i - 1] not used
                if (s.charAt(i - 1) == t.charAt(j - 1)) dp[i][j] += dp[i - 1][j - 1];   // or used for t[j - 1]
            }
        return dp[n][m];
    }

    // Two queues of passengers merge at one gate, each queue keeping its order. Can the gate see c?
    // ok[i][j]: the first i + j passengers at the gate are the first i of a and the first j of b.
    static boolean merges(String a, String b, String c) {
        int n = a.length(), m = b.length();
        if (n + m != c.length()) return false;                   // every passenger passes exactly once
        boolean[][] ok = new boolean[n + 1][m + 1];
        ok[0][0] = true;
        for (int i = 0; i <= n; i++)
            for (int j = 0; j <= m; j++) {
                if (i > 0 && ok[i - 1][j] && a.charAt(i - 1) == c.charAt(i + j - 1)) ok[i][j] = true;
                if (j > 0 && ok[i][j - 1] && b.charAt(j - 1) == c.charAt(i + j - 1)) ok[i][j] = true;
            }
        return ok[n][m];
    }

    // The tempting shortcut: take from a whenever a's next passenger fits.
    static boolean mergesGreedy(String a, String b, String c) {
        if (a.length() + b.length() != c.length()) return false;
        int i = 0, j = 0;
        for (int k = 0; k < c.length(); k++) {
            if (i < a.length() && a.charAt(i) == c.charAt(k)) i++;
            else if (j < b.length() && b.charAt(j) == c.charAt(k)) j++;
            else return false;
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println("ways to read abc in aabbcc: " + countWays("aabbcc", "abc"));
        System.out.println("ways to read ndls in nnddllss: " + countWays("nnddllss", "ndls"));
        System.out.println("ab and ac merge into acab: table " + merges("ab", "ac", "acab") + ", greedy " + mergesGreedy("ab", "ac", "acab"));
        System.out.println("ab and ac merge into abca: table " + merges("ab", "ac", "abca") + ", greedy " + mergesGreedy("ab", "ac", "abca"));
    }
}
