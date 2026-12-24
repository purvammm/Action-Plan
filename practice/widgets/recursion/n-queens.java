// Mirror of the recursion/n-queens engine (src/app/widgets/recursion.js): N-Queens by backtracking
// (LeetCode 51), close to the reference solution of P0051 but with the column and diagonal sets
// that the catalogue names: row - col is the same on every square of a diagonal, row + col on
// every square of an anti-diagonal. Each call of place puts one queen in its row: choose a square
// that no queen attacks, explore the next row, un-choose. queens lists the columns of the queens
// in rows 0..row-1. The hidden frames list is recorded as "stack", bottom first.
// Check: node tools/verify-widgets.mjs --only recursion/n-queens
import java.util.*;

class NQueens {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            solveNQueens(in.integer("n"));
        });
    }

    // @code-start
    static int n;
    static List<Integer> queens;
    static Set<Integer> cols, diags, antiDiags;
    static List<List<String>> solutions;

    static List<List<String>> solveNQueens(int size) {
        enter("solveNQueens(" + size + ")"); // @step
        n = size;
        queens = new ArrayList<>();
        cols = new HashSet<>();
        diags = new HashSet<>();
        antiDiags = new HashSet<>();
        solutions = new ArrayList<>();
        Steps.after("Start with an empty board", "n", n, "queens", queens, "cols", cols, "diags", diags, "antiDiags", antiDiags, "solutions", solutions, "stack", frames); // @step
        place(0);
        Steps.before("Return every solution", "solutions", solutions, "stack", frames); // @step
        return solutions;
    }

    static void place(int row) {
        enter("place(" + row + ")"); // @step
        if (row == n) {
            solutions.add(board());
            Steps.after("Record a full board", "row", row, "queens", queens, "solutions", solutions, "stack", frames); leave(); // @step
            return;
        }
        for (int col = 0; col < n; col++) {
            if (cols.contains(col) || diags.contains(row - col) || antiDiags.contains(row + col)) {
                continue;
            }
            queens.add(col);
            cols.add(col);
            diags.add(row - col);
            antiDiags.add(row + col);
            Steps.after("Choose a safe square", "row", row, "col", col, "queens", queens, "cols", cols, "diags", diags, "antiDiags", antiDiags, "stack", frames); // @step
            place(row + 1);
            queens.removeLast();
            cols.remove(col);
            diags.remove(row - col);
            antiDiags.remove(row + col);
            Steps.after("Un-choose and try the next column", "row", row, "col", col, "queens", queens, "cols", cols, "diags", diags, "antiDiags", antiDiags, "stack", frames); // @step
        }
        leave(); // @step
    }

    static List<String> board() {
        List<String> rows = new ArrayList<>();
        for (int col : queens) {
            char[] line = new char[n];
            Arrays.fill(line, '.');
            line[col] = 'Q';
            rows.add(new String(line));
        }
        return rows;
    }
    // @code-end
}
