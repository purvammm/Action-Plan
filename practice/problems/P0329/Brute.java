class Brute {
    // Walk every strictly increasing path from every cell, with no memory between walks.
    // Exponential in the worst case, but fine for grids of at most 4 x 4.
    public int longestIncreasingPath(int[][] matrix) {
        int best = 0;
        for (int r = 0; r < matrix.length; r++)
            for (int c = 0; c < matrix[0].length; c++) best = Math.max(best, walk(matrix, r, c));
        return best;
    }

    private int walk(int[][] m, int r, int c) {
        int best = 1;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int[] d : dirs) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < m.length && nc >= 0 && nc < m[0].length && m[nr][nc] > m[r][c])
                best = Math.max(best, 1 + walk(m, nr, nc));
        }
        return best;
    }
}
