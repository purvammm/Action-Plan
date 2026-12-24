class Brute {
    // Follows every right/down path and records the lowest running total on it; a path that starts
    // with health h is safe when h + lowest >= 1. C(m + n - 2, m - 1) paths: small grids only.
    public int calculateMinimumHP(int[][] dungeon) {
        return walk(dungeon, 0, 0, 0, Integer.MAX_VALUE);
    }

    private int walk(int[][] d, int r, int c, int sum, int lowest) {
        int m = d.length, n = d[0].length;
        sum += d[r][c];
        lowest = Math.min(lowest, sum);
        if (r == m - 1 && c == n - 1) return Math.max(1, 1 - lowest);
        int best = Integer.MAX_VALUE;
        if (r + 1 < m) best = Math.min(best, walk(d, r + 1, c, sum, lowest));
        if (c + 1 < n) best = Math.min(best, walk(d, r, c + 1, sum, lowest));
        return best;
    }
}
