// Wrong version w4 of P0174: Plain recursion from each room (generated from the reference by tools/run-java.mjs)
class Solution {
    public int calculateMinimumHP(int[][] dungeon) {
        return needAt(dungeon, 0, 0);
    }

    private int needAt(int[][] d, int r, int c) {                  // the least health on entering (r, c)
        int m = d.length, n = d[0].length;
        int after;
        if (r == m - 1 && c == n - 1) after = 1;
        else if (r == m - 1) after = needAt(d, r, c + 1);
        else if (c == n - 1) after = needAt(d, r + 1, c);
        else after = Math.min(needAt(d, r + 1, c), needAt(d, r, c + 1));
        return Math.max(1, after - d[r][c]);
    }
}
