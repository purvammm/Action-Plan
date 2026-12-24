import java.util.*;

// Two-string DP: one cell per pair of prefixes, three arrows into every cell.
class TwoStringDpTemplates {
    // State: dp[i][j] = the answer for a[0..i) and b[0..j). Row 0 and column 0 are the empty prefixes.
    // Invariant (row by row, left to right): when cell (i, j) is filled, its three sources
    // dp[i - 1][j - 1] (diagonal), dp[i - 1][j] (up) and dp[i][j - 1] (left) are already final.
    static int[][] lcsTable(String a, String b) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1];                       // what varies: the base row and column
        for (int i = 1; i <= n; i++) {
            char x = a.charAt(i - 1);                             // prefix length i ends at index i - 1
            for (int j = 1; j <= m; j++) {
                if (x == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1;       // diagonal: pair the two last letters
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);           // up or left: leave one out
            }
        }
        return dp;
    }

    // Reconstruction: walk back from (n, m), following an arrow that explains each cell's value.
    // Needs the full table. Append, then reverse once: insert(0, c) would cost O(length) per letter.
    static String lcsString(String a, String b, int[][] dp) {
        StringBuilder sb = new StringBuilder();
        int i = a.length(), j = b.length();
        while (i > 0 && j > 0) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) { sb.append(a.charAt(i - 1)); i--; j--; }
            else if (dp[i - 1][j] >= dp[i][j - 1]) i--;           // a tie may go either way
            else j--;
        }
        return sb.reverse().toString();
    }

    // The length alone: two rows, O(m) memory. prev is row i - 1, cur is row i.
    static int lcsLength(String a, String b) {
        int m = b.length();
        int[] prev = new int[m + 1], cur = new int[m + 1];
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= m; j++)
                cur[j] = a.charAt(i - 1) == b.charAt(j - 1) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
            int[] t = prev; prev = cur; cur = t;                  // swap, so no row is copied
        }
        return prev[m];
    }

    // Edit distance: dp[i][j] = the fewest inserts, deletes and replaces that turn a[0..i) into b[0..j).
    // Base cases: dp[i][0] = i (delete everything), dp[0][j] = j (insert everything).
    static int[][] editTable(String a, String b) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 0; i <= n; i++) dp[i][0] = i;
        for (int j = 0; j <= m; j++) dp[0][j] = j;
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1];   // keep
                else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1],                       // replace
                                    Math.min(dp[i - 1][j], dp[i][j - 1]));           // delete, insert
        return dp;
    }

    // The edit script, read from the corner: keep, replace, delete, insert, in that order of preference.
    static List<String> editScript(String a, String b, int[][] dp) {
        List<String> ops = new ArrayList<>();
        int i = a.length(), j = b.length();
        while (i > 0 || j > 0) {                                  // both strings must be used up
            if (i > 0 && j > 0 && a.charAt(i - 1) == b.charAt(j - 1)) { ops.add("keep " + a.charAt(i - 1)); i--; j--; }
            else if (i > 0 && j > 0 && dp[i][j] == dp[i - 1][j - 1] + 1) { ops.add("replace " + a.charAt(i - 1) + " by " + b.charAt(j - 1)); i--; j--; }
            else if (i > 0 && dp[i][j] == dp[i - 1][j] + 1) { ops.add("delete " + a.charAt(i - 1)); i--; }
            else { ops.add("insert " + b.charAt(j - 1)); j--; }
        }
        Collections.reverse(ops);
        return ops;
    }
}
