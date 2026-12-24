public class ClampCheck {
    // The Try it values: the fuel table with the clamp at every section, and with the clamp only at the end.
    static int need(int[][] fuel, boolean clampEverywhere) {
        int m = fuel.length, n = fuel[0].length;
        int[][] need = new int[m][n];
        for (int r = m - 1; r >= 0; r--)
            for (int c = n - 1; c >= 0; c--) {
                int after = (r == m - 1 && c == n - 1) ? 1
                        : r == m - 1 ? need[r][c + 1]
                        : c == n - 1 ? need[r + 1][c]
                        : Math.min(need[r + 1][c], need[r][c + 1]);
                need[r][c] = clampEverywhere ? Math.max(1, after - fuel[r][c]) : after - fuel[r][c];
            }
        return clampEverywhere ? need[0][0] : Math.max(1, need[0][0]);
    }

    public static void main(String[] args) {
        int[][] fuel = {{-2, 4}};
        System.out.println("fuel [[-2, 4]]: clamp at every section " + need(fuel, true) + ", clamp only at the end " + need(fuel, false));
        System.out.println("3 x 3 yard, centre closed: " + routes(new int[][] {{0, 0, 0}, {0, 1, 0}, {0, 0, 0}}) + " routes; open: "
                + routes(new int[3][3]) + " routes");
    }

    static long routes(int[][] closed) {
        int n = closed[0].length;
        long[] row = new long[n];
        row[0] = 1;
        for (int[] cells : closed)
            for (int c = 0; c < n; c++) {
                if (cells[c] == 1) row[c] = 0;
                else if (c > 0) row[c] += row[c - 1];
            }
        return row[n - 1];
    }
}
