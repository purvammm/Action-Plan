// Wrong version w1 of P0174: A forward DP that keeps the path needing less so far (generated from the reference by tools/run-java.mjs)
class Solution {
    public int calculateMinimumHP(int[][] dungeon) {
        int m = dungeon.length, n = dungeon[0].length;
        int[][] sum = new int[m][n];                       // the running total of the path kept into (r, c)
        int[][] low = new int[m][n];                       // the lowest running total on that path
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) {
                    sum[0][0] = low[0][0] = dungeon[0][0];
                    continue;
                }
                // keep the neighbour whose path needed less health so far (the higher lowest point),
                // and on a tie the one with more health left
                boolean fromAbove = c == 0 || (r > 0 && (low[r - 1][c] > low[r][c - 1]
                        || (low[r - 1][c] == low[r][c - 1] && sum[r - 1][c] >= sum[r][c - 1])));
                int pr = fromAbove ? r - 1 : r, pc = fromAbove ? c : c - 1;
                sum[r][c] = sum[pr][pc] + dungeon[r][c];
                low[r][c] = Math.min(low[pr][pc], sum[r][c]);
            }
        }
        return Math.max(1, 1 - low[m - 1][n - 1]);
    }
}
