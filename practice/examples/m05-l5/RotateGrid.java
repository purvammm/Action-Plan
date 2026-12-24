import java.util.Arrays;

public class RotateGrid {
    // Rotate an n x n matrix 90 degrees clockwise in place: (r, c) moves to (c, n - 1 - r).
    static void rotateClockwise(int[][] a) {
        int n = a.length;
        for (int r = 0; r < n; r++) {
            for (int c = r + 1; c < n; c++) {           // transpose: swap across the main diagonal, each pair once
                int t = a[r][c];
                a[r][c] = a[c][r];
                a[c][r] = t;
            }
        }
        System.out.println("transposed: " + Arrays.deepToString(a));
        for (int[] row : a) {                           // then reverse every row
            for (int i = 0, j = row.length - 1; i < j; i++, j--) {
                int t = row[i];
                row[i] = row[j];
                row[j] = t;
            }
        }
    }

    public static void main(String[] args) {
        // A platform display of 3 x 3 tiles, turned for a screen mounted on its side.
        int[][] tiles = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
        System.out.println("start:      " + Arrays.deepToString(tiles));
        rotateClockwise(tiles);
        System.out.println("clockwise:  " + Arrays.deepToString(tiles));
    }
}
