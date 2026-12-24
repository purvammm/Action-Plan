// Mirror of the dp/edit-distance engine (src/app/widgets/dp.js): edit distance (LeetCode 72).
// dp[i][j] is the fewest operations that turn a[0..i) into b[0..j); the diagonal is a replace (or a
// keep when the letters match), up is a delete, left is an insert. Then the walk back that names
// the operations (as in the reference solution of P0072) and the space-reduced version with two
// rows. main checks that both methods return the same number.
// Check: node tools/verify-widgets.mjs --only dp/edit-distance
import java.util.*;

class EditDistance {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            String a = in.str("a"), b = in.str("b");
            int table = minDistance(a, b);
            int two = minDistanceTwoRows(a, b);
            if (table != two) throw new IllegalStateException("two rows give " + two + ", the table " + table);
        });
    }

    // @code-start
    static int minDistance(String a, String b) {
        int n = a.length(), m = b.length();
        Steps.after("Read the input", "n", n, "m", m); // @step
        int[][] dp = new int[n + 1][m + 1];
        Steps.after("Name the state", "n", n, "m", m, "dp", dp); // @step
        for (int i = 0; i <= n; i++) {
            dp[i][0] = i;
            if (i == n) Steps.after("Set the base cases", "i", i, "dp", dp); // @step
        }
        for (int j = 0; j <= m; j++) {
            dp[0][j] = j;
            if (j == m) Steps.after("Set the base cases", "j", j, "dp", dp); // @step
        }
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) {
                    dp[i][j] = dp[i - 1][j - 1];
                    Steps.after("Fill the table", "i", i, "j", j, "dp", dp); // @step
                } else {
                    dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
                    Steps.after("Fill the table", "i", i, "j", j, "dp", dp); // @step
                }
            }
        }
        List<String> ops = new ArrayList<>();
        int i = n, j = m;
        Steps.after("Walk back to the operations", "i", i, "j", j, "ops", ops, "dp", dp); // @step
        while (i > 0 || j > 0) {
            String op;
            if (i > 0 && j > 0 && a.charAt(i - 1) == b.charAt(j - 1)) {
                op = "keep " + a.charAt(i - 1);
                i--;
                j--;
            } else if (i > 0 && j > 0 && dp[i][j] == dp[i - 1][j - 1] + 1) {
                op = "replace " + a.charAt(i - 1) + " by " + b.charAt(j - 1);
                i--;
                j--;
            } else if (i > 0 && dp[i][j] == dp[i - 1][j] + 1) {
                op = "delete " + a.charAt(i - 1);
                i--;
            } else {
                op = "insert " + b.charAt(j - 1);
                j--;
            }
            ops.add(0, op);
            Steps.after("Walk back to the operations", "i", i, "j", j, "op", op, "ops", ops, "dp", dp); // @step
        }
        Steps.before("Return the answer", "ops", ops, "dp", dp); // @step
        return dp[n][m];
    }

    static int minDistanceTwoRows(String a, String b) {
        int m = b.length();
        int[] prev = new int[m + 1];
        int[] cur = new int[m + 1];
        for (int j = 0; j <= m; j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= a.length(); i++) {
            cur[0] = i;
            for (int j = 1; j <= m; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) {
                    cur[j] = prev[j - 1];
                } else {
                    cur[j] = 1 + Math.min(prev[j - 1], Math.min(prev[j], cur[j - 1]));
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
