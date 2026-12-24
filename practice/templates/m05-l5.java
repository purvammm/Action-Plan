import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

class MatrixTemplates {
    // Index arithmetic for a rows x cols grid stored row by row.
    static int toId(int r, int c, int cols) { return r * cols + c; }
    static int rowOf(int id, int cols) { return id / cols; }          // divide by the number of COLUMNS
    static int colOf(int id, int cols) { return id % cols; }

    // The 4 neighbours (up, right, down, left); use 8 entries for diagonal moves as well.
    static final int[] DR = {-1, 0, 1, 0};
    static final int[] DC = {0, 1, 0, -1};
    static List<int[]> neighbours(int r, int c, int rows, int cols) {
        List<int[]> out = new ArrayList<>();
        for (int d = 0; d < 4; d++) {
            int nr = r + DR[d], nc = c + DC[d];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.add(new int[]{nr, nc});   // bounds first
        }
        return out;
    }

    // Spiral order. Invariant: the cells not listed yet are exactly rows top..bottom, columns left..right.
    static List<Integer> spiralOrder(int[][] m) {
        List<Integer> out = new ArrayList<>();
        int top = 0, bottom = m.length - 1, left = 0, right = m[0].length - 1;   // m[0].length: columns
        while (top <= bottom && left <= right) {
            for (int c = left; c <= right; c++) out.add(m[top][c]);
            top++;
            for (int r = top; r <= bottom; r++) out.add(m[r][right]);
            right--;
            if (top <= bottom) {                                     // a row is still left
                for (int c = right; c >= left; c--) out.add(m[bottom][c]);
                bottom--;
            }
            if (left <= right) {                                     // a column is still left
                for (int r = bottom; r >= top; r--) out.add(m[r][left]);
                left++;
            }
        }
        return out;
    }

    // Rotate an n x n matrix 90 degrees clockwise in place: (r, c) -> (c, n - 1 - r).
    // Transpose (r, c) -> (c, r), then reverse each row (c, j) -> (c, n - 1 - j).
    // Counter-clockwise: reverse each row first, then transpose.
    static void rotateClockwise(int[][] a) {
        int n = a.length;
        for (int r = 0; r < n; r++)
            for (int c = r + 1; c < n; c++) {                        // c > r: each pair swapped once
                int t = a[r][c]; a[r][c] = a[c][r]; a[c][r] = t;
            }
        for (int[] row : a)
            for (int i = 0, j = row.length - 1; i < j; i++, j--) {
                int t = row[i]; row[i] = row[j]; row[j] = t;
            }
    }

    // Mark without extra space: row 0 and column 0 hold the markers for the inner cells.
    // Their own state is saved first and they are overwritten last, so no marker is read after it changed.
    static void setZeroes(int[][] g) {
        int m = g.length, n = g[0].length;
        boolean firstRow = false, firstCol = false;
        for (int c = 0; c < n; c++) if (g[0][c] == 0) firstRow = true;
        for (int r = 0; r < m; r++) if (g[r][0] == 0) firstCol = true;
        for (int r = 1; r < m; r++)
            for (int c = 1; c < n; c++)
                if (g[r][c] == 0) { g[r][0] = 0; g[0][c] = 0; }
        for (int r = 1; r < m; r++)
            for (int c = 1; c < n; c++)
                if (g[r][0] == 0 || g[0][c] == 0) g[r][c] = 0;
        if (firstRow) Arrays.fill(g[0], 0);
        if (firstCol) for (int r = 0; r < m; r++) g[r][0] = 0;
    }

    // Diagonals: r - c is constant on a top-left to bottom-right diagonal (index r - c + cols - 1),
    // and r + c on a top-right to bottom-left one; a rows x cols grid has rows + cols - 1 of each.
    static int[] antiDiagonalSums(int[][] g) {
        int rows = g.length, cols = g[0].length;
        int[] sum = new int[rows + cols - 1];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) sum[r + c] += g[r][c];
        return sum;
    }
}
