import java.util.*;

// Lesson 17.4, try it: a memo keyed by (row, column, letter index) in word search. The answer of
// a call also depends on which cells the current path has used, which the key leaves out.
public class MemoWordSearch {
    static char[][] board;
    static String word;
    static Map<Integer, Boolean> memo;

    static boolean walk(int r, int c, int k, boolean useMemo) {
        if (k == word.length()) return true;
        if (r < 0 || c < 0 || r >= board.length || c >= board[0].length || board[r][c] != word.charAt(k)) return false;
        int key = (r * board[0].length + c) * (word.length() + 1) + k;
        if (useMemo && memo.containsKey(key)) return memo.get(key);
        char saved = board[r][c];
        board[r][c] = '#';                                     // the cell joins the path
        boolean found = walk(r + 1, c, k + 1, useMemo) || walk(r - 1, c, k + 1, useMemo)
                     || walk(r, c + 1, k + 1, useMemo) || walk(r, c - 1, k + 1, useMemo);
        board[r][c] = saved;                                   // and leaves it
        if (useMemo) memo.put(key, found);
        return found;
    }

    static boolean exists(char[][] grid, String w, boolean useMemo) {
        board = grid;
        word = w;
        memo = new HashMap<>();
        for (int r = 0; r < grid.length; r++)
            for (int c = 0; c < grid[0].length; c++)
                if (walk(r, c, 0, useMemo)) return true;
        return false;
    }

    public static void main(String[] args) {
        char[][] grid = {{'B', 'A', 'B'}, {'B', 'A', 'A'}};
        System.out.println("board " + Arrays.deepToString(grid) + ", word ABAB");
        System.out.println("  plain search:            " + exists(grid, "ABAB", false));
        System.out.println("  memo keyed by (r, c, k): " + exists(grid, "ABAB", true));
    }
}
