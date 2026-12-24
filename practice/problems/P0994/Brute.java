class Brute {
    // Simulate minute by minute on copies of the grid: in each minute, a fresh orange rots when a
    // neighbour was rotten at the start of that minute. Stop when a minute changes nothing.
    // O((rows * cols)^2) time.
    public int orangesRotting(int[][] grid) {
        int rows = grid.length, cols = grid[0].length, minutes = 0;
        int[][] now = new int[rows][];
        for (int r = 0; r < rows; r++) now[r] = grid[r].clone();
        while (true) {
            int[][] next = new int[rows][];
            for (int r = 0; r < rows; r++) next[r] = now[r].clone();
            boolean changed = false;
            for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) {
                if (now[r][c] != 1) continue;
                boolean nearRot = (r > 0 && now[r - 1][c] == 2) || (r + 1 < rows && now[r + 1][c] == 2)
                        || (c > 0 && now[r][c - 1] == 2) || (c + 1 < cols && now[r][c + 1] == 2);
                if (nearRot) { next[r][c] = 2; changed = true; }
            }
            if (!changed) break;
            now = next;
            minutes++;
        }
        for (int[] row : now) for (int x : row) if (x == 1) return -1;
        return minutes;
    }
}
