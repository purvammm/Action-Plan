import java.util.*;

class Brute {
    // Tries every permutation of the columns (one queen per row and per column) and keeps the
    // ones in which no two queens share a diagonal, checked only once the board is full.
    public List<List<String>> solveNQueens(int n) {
        List<List<String>> out = new ArrayList<>();
        permute(new int[n], new boolean[n], 0, out);
        return out;
    }

    private void permute(int[] q, boolean[] used, int row, List<List<String>> out) {
        int n = q.length;
        if (row == n) {
            for (int i = 0; i < n; i++)
                for (int j = i + 1; j < n; j++)
                    if (Math.abs(q[i] - q[j]) == j - i) return;
            List<String> board = new ArrayList<>();
            for (int r = 0; r < n; r++) {
                StringBuilder sb = new StringBuilder();
                for (int c = 0; c < n; c++) sb.append(c == q[r] ? 'Q' : '.');
                board.add(sb.toString());
            }
            out.add(board);
            return;
        }
        for (int c = 0; c < n; c++) {
            if (used[c]) continue;
            used[c] = true;
            q[row] = c;
            permute(q, used, row + 1, out);
            used[c] = false;
        }
    }
}
