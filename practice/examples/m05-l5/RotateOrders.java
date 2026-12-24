import java.util.Arrays;

public class RotateOrders {
    static int[][] copy(int[][] a) {
        int[][] b = new int[a.length][];
        for (int r = 0; r < a.length; r++) b[r] = a[r].clone();
        return b;
    }

    static void transpose(int[][] a) {
        for (int r = 0; r < a.length; r++)
            for (int c = r + 1; c < a.length; c++) { int t = a[r][c]; a[r][c] = a[c][r]; a[c][r] = t; }
    }

    static void reverseRows(int[][] a) {                 // mirror left to right
        for (int[] row : a)
            for (int i = 0, j = row.length - 1; i < j; i++, j--) { int t = row[i]; row[i] = row[j]; row[j] = t; }
    }

    static void reverseColumns(int[][] a) {              // mirror top to bottom
        for (int i = 0, j = a.length - 1; i < j; i++, j--) { int[] t = a[i]; a[i] = a[j]; a[j] = t; }
    }

    public static void main(String[] args) {
        int[][] start = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
        int[][] a = copy(start), b = copy(start), c = copy(start);
        transpose(a); reverseRows(a);
        reverseRows(b); transpose(b);
        transpose(c); reverseColumns(c);
        System.out.println("transpose, then reverse rows:    " + Arrays.deepToString(a));
        System.out.println("reverse rows, then transpose:    " + Arrays.deepToString(b));
        System.out.println("transpose, then reverse columns: " + Arrays.deepToString(c));
    }
}
