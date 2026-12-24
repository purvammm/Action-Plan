// Wrong version w3 of P1631: Trying every route with a DFS (generated from the reference by tools/run-java.mjs)
class Solution {
    private int best = Integer.MAX_VALUE;

    public int minimumEffortPath(int[][] heights) {
        boolean[][] onPath = new boolean[heights.length][heights[0].length];
        walk(heights, 0, 0, 0, onPath);
        return best;
    }

    private void walk(int[][] h, int r, int c, int effort, boolean[][] onPath) {
        if (r == h.length - 1 && c == h[0].length - 1) { best = Math.min(best, effort); return; }
        onPath[r][c] = true;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int[] d : dirs) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < h.length && nc >= 0 && nc < h[0].length && !onPath[nr][nc])
                walk(h, nr, nc, Math.max(effort, Math.abs(h[nr][nc] - h[r][c])), onPath);
        }
        onPath[r][c] = false;                       // so that other routes may use this cell
    }
}
