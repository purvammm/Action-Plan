import java.util.*;

// Lesson 17.3 · Pruning and constraint search. Test every constraint at the moment a choice is
// made, in O(1) from marks that describe the partial answer; a failed test cuts off the whole
// subtree below the choice. Undo every mark on the way back, unless the state is a parameter.
class ConstraintSearch {

    // GRID PATH: can a path of side-adjacent cells, each used at most once, spell word?
    static boolean spells(char[][] grid, String word) {
        for (int r = 0; r < grid.length; r++)
            for (int c = 0; c < grid[0].length; c++)
                if (walk(grid, word, 0, r, c)) return true;
        return false;
    }

    // Invariant: the cells marked '#' are exactly the current path, and it spells word[0..k).
    private static boolean walk(char[][] grid, String word, int k, int r, int c) {
        if (k == word.length()) return true;             // every letter matched
        if (r < 0 || c < 0 || r >= grid.length || c >= grid[0].length) return false;   // bounds first
        if (grid[r][c] != word.charAt(k)) return false;  // prune: wrong letter, or a cell already on the path
        char saved = grid[r][c];
        grid[r][c] = '#';                                // choose: the cell joins the path
        boolean found = walk(grid, word, k + 1, r + 1, c) || walk(grid, word, k + 1, r - 1, c)
                     || walk(grid, word, k + 1, r, c + 1) || walk(grid, word, k + 1, r, c - 1);
        grid[r][c] = saved;                              // un-choose: another path may use this cell
        return found;
    }

    // EQUAL SPLIT: can items be split into k groups with equal sums?
    static boolean canSplit(int[] items, int k) {
        int total = Arrays.stream(items).sum();
        if (k <= 0 || total % k != 0) return false;
        int[] a = items.clone();
        Arrays.sort(a);
        for (int l = 0, r = a.length - 1; l < r; l++, r--) { int t = a[l]; a[l] = a[r]; a[r] = t; }   // largest first
        if (a.length > 0 && a[0] > total / k) return false;
        return place(a, 0, new int[k], total / k);
    }

    // Invariant: a[0..i) are placed, every load is at most target, and the loads sum to a[0..i).
    private static boolean place(int[] a, int i, int[] load, int target) {
        if (i == a.length) return true;                  // nothing over target and the totals match
        for (int g = 0; g < load.length; g++) {
            if (load[g] + a[i] > target) continue;       // prune: over the target
            if (g > 0 && load[g] == load[g - 1]) continue;   // symmetry: an equal load gives the same subtree
            load[g] += a[i];                             // choose
            if (place(a, i + 1, load, target)) return true;   // stop at the first answer
            load[g] -= a[i];                             // un-choose
        }
        return false;
    }

    // N-QUEENS, COUNTED WITH BITMASKS: bit c of a mask is column c of the current row.
    static int queens(int n) {
        return queens(n, 0, 0, 0, 0);
    }

    // Invariant: the queens in rows 0..row-1 are pairwise safe; cols, left and right mark exactly
    // the squares of this row that they attack.
    private static int queens(int n, int row, int cols, int left, int right) {
        if (row == n) return 1;
        int count = 0;
        for (int free = ~(cols | left | right) & ((1 << n) - 1); free != 0; free &= free - 1) {
            int bit = free & -free;                      // the lowest safe column
            count += queens(n, row + 1, cols | bit, (left | bit) << 1, (right | bit) >> 1);
        }
        return count;                                    // masks were copies: nothing to undo
    }
}
