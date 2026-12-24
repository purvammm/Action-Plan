// Wrong version w3 of P0174: Treating health 0 as alive (generated from the reference by tools/run-java.mjs)
class Solution {
    public int calculateMinimumHP(int[][] dungeon) {
        int m = dungeon.length, n = dungeon[0].length;
        int[] need = new int[n];        // need[c]: the least health on entering (r, c) that still reaches the princess
        // Invariant: when cell (r, c) is computed, need[c + 1..n) already holds row r and need[c..n)
        // still holds row r + 1 (the cells below).
        for (int r = m - 1; r >= 0; r--) {
            for (int c = n - 1; c >= 0; c--) {
                int after;                                        // the least health needed on leaving (r, c)
                if (r == m - 1 && c == n - 1) after = 0;          // health 0 read as still alive
                else if (r == m - 1) after = need[c + 1];         // bottom row: only right
                else if (c == n - 1) after = need[c];             // right column: only down
                else after = Math.min(need[c], need[c + 1]);      // the easier of down and right
                need[c] = Math.max(0, after - dungeon[r][c]);     // never below 0
            }
        }
        return need[0];
    }
}
