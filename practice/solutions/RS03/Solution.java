class Solution {
    public int[] countFreeSeats(int[][] seats, int[][] queries) {
        int rows = seats.length, cols = seats[0].length;
        // free[i][j] = free seats in rows 0..i-1 and columns 0..j-1; row 0 and column 0 stay zero.
        int[][] free = new int[rows + 1][cols + 1];
        for (int i = 0; i < rows; i++)
            for (int j = 0; j < cols; j++)
                free[i + 1][j + 1] = (1 - seats[i][j]) + free[i][j + 1] + free[i + 1][j] - free[i][j];

        int[] answer = new int[queries.length];
        // Invariant: answer[0..k) holds the free-seat counts of the first k blocks.
        for (int k = 0; k < queries.length; k++) {
            int r1 = queries[k][0], c1 = queries[k][1], r2 = queries[k][2], c2 = queries[k][3];
            // the big rectangle, minus the strip above, minus the strip to the left, plus their overlap
            answer[k] = free[r2 + 1][c2 + 1] - free[r1][c2 + 1] - free[r2 + 1][c1] + free[r1][c1];
            Trace.row("query [r1, c1, r2, c2]", queries[k], "A = free[r2+1][c2+1]", free[r2 + 1][c2 + 1], "B = free[r1][c2+1]", free[r1][c2 + 1], "C = free[r2+1][c1]", free[r2 + 1][c1], "D = free[r1][c1]", free[r1][c1], "A − B − C + D", answer[k]); // @trace
        }
        return answer;
    }
}
