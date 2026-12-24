// Wrong version w3 of P0212: One Word Search per word (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<String> findWords(char[][] board, String[] words) {
        List<String> out = new ArrayList<>();
        for (String w : words) if (exists(board, w)) out.add(w);   // a full grid search per word
        return out;
    }

    private boolean exists(char[][] board, String w) {
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++)
                if (dfs(board, w, 0, r, c)) return true;
        return false;
    }

    private boolean dfs(char[][] board, String w, int k, int r, int c) {
        if (k == w.length()) return true;
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length || board[r][c] != w.charAt(k)) return false;
        char ch = board[r][c];
        board[r][c] = '#';
        boolean ok = dfs(board, w, k + 1, r + 1, c) || dfs(board, w, k + 1, r - 1, c)
                || dfs(board, w, k + 1, r, c + 1) || dfs(board, w, k + 1, r, c - 1);
        board[r][c] = ch;
        return ok;
    }
}
