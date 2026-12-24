public class DepartureBoard {
    static String hhmm(int minutes) {
        return String.format("%02d:%02d", minutes / 60, minutes % 60);
    }

    // The board, read row by row, is one sorted list of rows * cols values: flat id i is the cell
    // (i / cols, i % cols). Lower bound over the flat ids [0, rows * cols).
    // Invariant: every flat id below lo holds a time < t; every id from hi on holds a time >= t.
    static int[] firstAtOrAfter(int[][] board, int t) {
        int rows = board.length, cols = board[0].length;
        int lo = 0, hi = rows * cols;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int r = mid / cols, c = mid % cols;                 // divide by the number of COLUMNS
            System.out.printf("  lo=%2d hi=%2d mid=%2d -> (%d, %d) %s%n", lo, hi, mid, r, c, hhmm(board[r][c]));
            if (board[r][c] >= t) hi = mid;
            else lo = mid + 1;
        }
        return lo < rows * cols ? new int[]{lo / cols, lo % cols} : null;
    }

    public static void main(String[] args) {
        // A printed Rail Saathi departure board: four departures per row, in time order.
        int[][] board = {
            {330, 345, 410, 465},
            {525, 600, 615, 640},
            {705, 790, 815, 900}
        };
        for (int t : new int[]{615, 700, 1000}) {
            System.out.println("first departure at or after " + hhmm(t) + ":");
            int[] cell = firstAtOrAfter(board, t);
            System.out.println("  " + (cell == null ? "none: lo = rows * cols = 12" : "cell (" + cell[0] + ", " + cell[1] + ") = " + hhmm(board[cell[0]][cell[1]])));
        }
        int id = 5;
        System.out.println("flat id 5: (5 / 4, 5 % 4) = (1, 1) holds " + hhmm(board[id / 4][id % 4])
                + "; dividing by the 3 rows gives (5 / 3, 5 % 3) = (1, 2), which holds " + hhmm(board[id / 3][id % 3]));
    }
}
