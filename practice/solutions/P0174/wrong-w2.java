// Wrong version w2 of P0174: Clamping at 1 only at the end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int calculateMinimumHP(int[][] dungeon) {
        int m = dungeon.length, n = dungeon[0].length;
        int[] need = new int[n];
        for (int r = m - 1; r >= 0; r--) {
            for (int c = n - 1; c >= 0; c--) {
                int after;
                if (r == m - 1 && c == n - 1) after = 1;
                else if (r == m - 1) after = need[c + 1];
                else if (c == n - 1) after = need[c];
                else after = Math.min(need[c], need[c + 1]);
                need[c] = after - dungeon[r][c];                  // may drop to 0 or below after a potion
            }
        }
        return Math.max(1, need[0]);                              // the start needs at least 1
    }
}
