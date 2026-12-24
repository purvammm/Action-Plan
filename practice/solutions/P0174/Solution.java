class Solution {
    public int calculateMinimumHP(int[][] dungeon) {
        int m = dungeon.length, n = dungeon[0].length;
        int[] need = new int[n];        // need[c]: the least health on entering (r, c) that still reaches the princess
        // Invariant: when cell (r, c) is computed, need[c + 1..n) already holds row r and need[c..n)
        // still holds row r + 1 (the cells below).
        for (int r = m - 1; r >= 0; r--) {
            for (int c = n - 1; c >= 0; c--) {
                int after;                                        // the least health needed on leaving (r, c)
                if (r == m - 1 && c == n - 1) after = 1;          // the princess's room: alive means at least 1
                else if (r == m - 1) after = need[c + 1];         // bottom row: only right
                else if (c == n - 1) after = need[c];             // right column: only down
                else after = Math.min(need[c], need[c + 1]);      // the easier of down and right
                need[c] = Math.max(1, after - dungeon[r][c]);     // never below 1, even before a big potion
                Trace.row("r", r, "c", c, "dungeon[r][c]", dungeon[r][c], "after", after, "need (row so far)", need.clone()); // @trace
            }
        }
        return need[0];
    }
}
