// Wrong version w3 of P0329: A flood-fill visited array instead of a memo (generated from the reference by tools/run-java.mjs)
class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public int longestIncreasingPath(int[][] matrix) {
        boolean[][] visited = new boolean[matrix.length][matrix[0].length];
        int best = 0;
        for (int r = 0; r < matrix.length; r++)
            for (int c = 0; c < matrix[0].length; c++)
                if (!visited[r][c]) best = Math.max(best, dfs(matrix, r, c, visited));
        return best;
    }

    private int dfs(int[][] m, int r, int c, boolean[][] visited) {
        visited[r][c] = true;                  // marked as in a flood fill, never cleared
        int best = 1;
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < m.length && nc >= 0 && nc < m[0].length && !visited[nr][nc] && m[nr][nc] > m[r][c])
                best = Math.max(best, 1 + dfs(m, nr, nc, visited));
        }
        return best;
    }
}
