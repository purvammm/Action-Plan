import java.util.Arrays;

public class TransposeTwice {
    public static void main(String[] args) {
        int[][] a = {{1, 2}, {3, 4}};
        for (int r = 0; r < 2; r++)
            for (int c = 0; c < 2; c++) { int t = a[r][c]; a[r][c] = a[c][r]; a[c][r] = t; }   // every pair swapped twice
        System.out.println("c from 0:     " + Arrays.deepToString(a));

        int[][] b = {{1, 2}, {3, 4}};
        for (int r = 0; r < 2; r++)
            for (int c = r + 1; c < 2; c++) { int t = b[r][c]; b[r][c] = b[c][r]; b[c][r] = t; }
        System.out.println("c from r + 1: " + Arrays.deepToString(b));
    }
}
