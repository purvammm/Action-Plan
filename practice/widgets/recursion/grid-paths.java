// Mirror of the recursion/grid-paths engine (src/app/widgets/recursion.js): unique right/down
// paths in an m x n grid (LeetCode 62), as in the reference solution of P0062: paths(r, c)
// counts the paths from (0, 0) to cell (r, c); the top row and the left column have one path;
// memo[r][c] = 0 means "not computed yet". The memo toggle (useMemo) decides whether memo exists.
// Check: node tools/verify-widgets.mjs --only recursion/grid-paths
import java.util.*;

class GridPaths {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            uniquePaths(in.integer("m"), in.integer("n"), in.bool("memo"));
        });
    }

    // @code-start
    static int uniquePaths(int m, int n, boolean useMemo) {
        enter("uniquePaths(" + m + ", " + n + ")"); // @step
        int[][] memo = useMemo ? new int[m][n] : null;
        Steps.after("Set up the memo", "m", m, "n", n, "useMemo", useMemo, "memo", memo, "stack", frames); // @step
        return paths(m - 1, n - 1, memo);
    }

    static int paths(int r, int c, int[][] memo) {
        enter("paths(" + r + ", " + c + ")"); Steps.after("Make the call", "r", r, "c", c, "memo", memo, "stack", frames); // @step
        if (r == 0 || c == 0) {
            Steps.before("Return a base case", "r", r, "c", c, "memo", memo, "returns", 1, "stack", frames); leave(); // @step
            return 1;
        }
        if (memo != null && memo[r][c] != 0) {
            Steps.before("Reuse the memo", "r", r, "c", c, "memo", memo, "returns", memo[r][c], "stack", frames); leave(); // @step
            return memo[r][c];
        }
        int fromAbove = paths(r - 1, c, memo);
        Steps.after("Collect the results", "r", r, "c", c, "memo", memo, "fromAbove", fromAbove, "stack", frames); // @step
        int fromLeft = paths(r, c - 1, memo);
        Steps.after("Collect the results", "r", r, "c", c, "memo", memo, "fromAbove", fromAbove, "fromLeft", fromLeft, "stack", frames); // @step
        if (memo != null) {
            memo[r][c] = fromAbove + fromLeft;
        }
        Steps.before("Return the sum", "r", r, "c", c, "memo", memo, "fromAbove", fromAbove, "fromLeft", fromLeft, "returns", fromAbove + fromLeft, "stack", frames); leave(); // @step
        return fromAbove + fromLeft;
    }
    // @code-end
}
