// Wrong version w1 of P0079: Not restoring a cell after its search (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean exist(char[][] board, String word) {
        int rows = board.length, cols = board[0].length;
        if (word.length() > rows * cols) return false;             // not enough cells
        int[] available = new int[128];
        for (char[] row : board) for (char ch : row) available[ch]++;
        for (int i = 0; i < word.length(); i++)
            if (--available[word.charAt(i)] < 0) return false;     // the board lacks a letter: no search needed
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (dfs(board, word, 0, r, c)) return true;
        return false;
    }

    // Invariant: word[0..k) has been matched along a path of distinct adjacent cells, which are
    // marked '#'; the call tries to match word[k..] starting at cell (r, c).
    private boolean dfs(char[][] board, String word, int k, int r, int c) {
        if (k == word.length()) return true;                       // the whole word is matched
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;
        if (board[r][c] != word.charAt(k)) return false;           // a different letter, or '#': already on the path
        char saved = board[r][c];
        board[r][c] = '#';                                         // choose: the cell joins the path
        boolean found = dfs(board, word, k + 1, r + 1, c) || dfs(board, word, k + 1, r - 1, c)
                || dfs(board, word, k + 1, r, c + 1) || dfs(board, word, k + 1, r, c - 1);
        return found;
    }
}
