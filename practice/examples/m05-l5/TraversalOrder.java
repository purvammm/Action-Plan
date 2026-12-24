// Summing a 4000 x 4000 int matrix row by row and column by column. A Java int[][] is an array
// of row arrays, each row one contiguous block, so the row-by-row loop reads memory in order.
// Timings depend on the machine; the program runs three rounds. Run: java --source 21 TraversalOrder.java
public class TraversalOrder {
    public static void main(String[] args) {
        int n = 4000;
        int[][] a = new int[n][n];
        for (int r = 0; r < n; r++) for (int c = 0; c < n; c++) a[r][c] = r ^ c;
        for (int round = 1; round <= 3; round++) {
            long t0 = System.nanoTime(), byRow = 0, byColumn = 0;
            for (int r = 0; r < n; r++) for (int c = 0; c < n; c++) byRow += a[r][c];
            long t1 = System.nanoTime();
            for (int c = 0; c < n; c++) for (int r = 0; r < n; r++) byColumn += a[r][c];
            long t2 = System.nanoTime();
            System.out.printf("round %d: row by row %.1f ms, column by column %.1f ms (same sum: %b)%n",
                    round, (t1 - t0) / 1e6, (t2 - t1) / 1e6, byRow == byColumn);
        }
    }
}
