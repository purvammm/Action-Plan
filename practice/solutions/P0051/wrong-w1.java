// Wrong version w1 of P0051: Checking only one family of diagonals (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private int n;
    private int[] queenCol;                  // queenCol[r] is the column of the queen in row r
    private boolean[] cols, diag, anti;      // occupied columns, r + c diagonals, r - c + n - 1 diagonals
    private List<List<String>> result;

    public List<List<String>> solveNQueens(int n) {
        this.n = n;
        queenCol = new int[n];
        cols = new boolean[n];
        diag = new boolean[2 * n - 1];
        anti = new boolean[2 * n - 1];
        result = new ArrayList<>();
        backtrack(0);
        return result;
    }

    // Invariant: rows 0..row-1 hold one queen each and no two of them attack each other; cols,
    // diag and anti mark exactly the column and the two diagonals of each of those queens.
    private void backtrack(int row) {
        if (row == n) {                                         // every row has a queen
            result.add(board());
            return;
        }
        for (int c = 0; c < n; c++) {
            if (cols[c] || diag[row + c]) continue;                             // one diagonal direction only
            queenCol[row] = c;                                  // choose
            cols[c] = diag[row + c] = anti[row - c + n - 1] = true;
            backtrack(row + 1);                                 // explore
            cols[c] = diag[row + c] = anti[row - c + n - 1] = false;            // un-choose
        }
    }

    private List<String> board() {
        List<String> rows = new ArrayList<>(n);
        for (int r = 0; r < n; r++) {
            char[] line = new char[n];
            Arrays.fill(line, '.');
            line[queenCol[r]] = 'Q';
            rows.add(new String(line));
        }
        return rows;
    }

}
