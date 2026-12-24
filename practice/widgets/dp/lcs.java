// Mirror of the dp/lcs engine (src/app/widgets/dp.js): the longest common subsequence (LeetCode
// 1143). dp[i][j] is the LCS length of a[0..i) and b[0..j); row 0 and column 0 stay 0. Then the walk
// back from dp[n][m] that rebuilds one LCS (a tie goes up, as in the reference solution of P1143),
// and the space-reduced version with two rows. main checks that the lengths agree.
// Check: node tools/verify-widgets.mjs --only dp/lcs
class Lcs {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            String a = in.str("a"), b = in.str("b");
            String s = longestCommonSubsequence(a, b);
            int len = lcsTwoRows(a, b);
            if (s.length() != len) throw new IllegalStateException("two rows give " + len + ", the walk " + s);
        });
    }

    // @code-start
    static String longestCommonSubsequence(String a, String b) {
        int n = a.length(), m = b.length();
        Steps.after("Read the input", "n", n, "m", m); // @step
        int[][] dp = new int[n + 1][m + 1];
        Steps.after("Name the state", "n", n, "m", m, "dp", dp); // @step
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                boolean match = a.charAt(i - 1) == b.charAt(j - 1);
                if (match) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                    Steps.after("Fill the table", "i", i, "j", j, "match", match, "dp", dp); // @step
                } else {
                    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
                    Steps.after("Fill the table", "i", i, "j", j, "match", match, "dp", dp); // @step
                }
            }
        }
        StringBuilder out = new StringBuilder();
        int i = n, j = m;
        Steps.after("Walk back from the corner", "i", i, "j", j, "out", out.toString(), "dp", dp); // @step
        while (i > 0 && j > 0) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) {
                out.insert(0, a.charAt(i - 1));
                i--;
                j--;
                Steps.after("Walk back from the corner", "i", i, "j", j, "out", out.toString(), "dp", dp); // @step
            } else if (dp[i - 1][j] >= dp[i][j - 1]) {
                i--;
                Steps.after("Walk back from the corner", "i", i, "j", j, "out", out.toString(), "dp", dp); // @step
            } else {
                j--;
                Steps.after("Walk back from the corner", "i", i, "j", j, "out", out.toString(), "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "i", i, "j", j, "out", out.toString(), "dp", dp); // @step
        return out.toString();
    }

    static int lcsTwoRows(String a, String b) {
        int m = b.length();
        int[] prev = new int[m + 1];
        int[] cur = new int[m + 1];
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= m; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) {
                    cur[j] = prev[j - 1] + 1;
                } else {
                    cur[j] = Math.max(prev[j], cur[j - 1]);
                }
            }
            int[] t = prev;
            prev = cur;
            cur = t;
        }
        Steps.before("Keep only two rows", "prev", prev, "cur", cur); // @step
        return prev[m];
    }
    // @code-end
}
