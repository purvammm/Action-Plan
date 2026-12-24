// The base row of edit distance, copied from LCS by mistake, and fixed.
public class BaseRow {
    static int minDistance(String a, String b, boolean copiedFromLcs) {
        int n = a.length(), m = b.length();
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 0; i <= n; i++) dp[i][0] = i;
        for (int j = 0; j <= m; j++) dp[0][j] = copiedFromLcs ? 0 : j;     // the line to fix
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1) ? dp[i - 1][j - 1]
                         : 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
        return dp[n][m];
    }

    public static void main(String[] args) {
        for (String[] p : new String[][]{{"a", "abc"}, {"", "kota"}, {"kota", ""}})
            System.out.println("\"" + p[0] + "\" -> \"" + p[1] + "\": base row 0 gives " + minDistance(p[0], p[1], true)
                + ", base row j gives " + minDistance(p[0], p[1], false));
    }
}
