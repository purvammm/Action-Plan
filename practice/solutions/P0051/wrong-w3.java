// Wrong version w3 of P0051: Checking only complete boards (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> solveNQueens(int n) {
        List<List<String>> result = new ArrayList<>();
        place(0, new int[n], result);
        return result;
    }

    // Every row may take any column; a board is checked only when it is full.
    private void place(int row, int[] queenCol, List<List<String>> result) {
        int n = queenCol.length;
        if (row == n) {
            if (valid(queenCol)) result.add(board(queenCol));
            return;
        }
        for (int c = 0; c < n; c++) {
            queenCol[row] = c;
            place(row + 1, queenCol, result);
        }
    }

    private boolean valid(int[] q) {
        for (int i = 0; i < q.length; i++)
            for (int j = i + 1; j < q.length; j++)
                if (q[i] == q[j] || Math.abs(q[i] - q[j]) == j - i) return false;
        return true;
    }

    private List<String> board(int[] q) {
        List<String> rows = new ArrayList<>();
        for (int c : q) {
            char[] line = new char[q.length];
            Arrays.fill(line, '.');
            line[c] = 'Q';
            rows.add(new String(line));
        }
        return rows;
    }
}
