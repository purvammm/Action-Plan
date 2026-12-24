import java.util.Arrays;

public class BlockedSeats {
    // A 0 marks a seat with a faulty vent; its whole row and column must be blocked (set to 0).
    // Row 0 and column 0 serve as the markers, so they are handled last, after saving their own state.
    static void blockRowsAndColumns(int[][] g) {
        int m = g.length, n = g[0].length;
        boolean firstRow = false, firstCol = false;
        for (int c = 0; c < n; c++) if (g[0][c] == 0) firstRow = true;
        for (int r = 0; r < m; r++) if (g[r][0] == 0) firstCol = true;
        for (int r = 1; r < m; r++)                     // record each inner zero in its row's and column's marker
            for (int c = 1; c < n; c++)
                if (g[r][c] == 0) { g[r][0] = 0; g[0][c] = 0; }
        for (int r = 1; r < m; r++)                     // apply the markers to the inner cells
            for (int c = 1; c < n; c++)
                if (g[r][0] == 0 || g[0][c] == 0) g[r][c] = 0;
        if (firstRow) Arrays.fill(g[0], 0);             // now the markers themselves
        if (firstCol) for (int r = 0; r < m; r++) g[r][0] = 0;
    }

    public static void main(String[] args) {
        int[][] seats = {{1, 1, 1, 1}, {1, 0, 1, 1}, {1, 1, 1, 0}};
        blockRowsAndColumns(seats);
        System.out.println(Arrays.deepToString(seats));
    }
}
