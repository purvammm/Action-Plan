import java.util.*;

class Brute {
    // Word Search for every word on its own: a depth-first search from every cell with a separate
    // visited array. Simple and obviously right, but it repeats the work for shared prefixes.
    public List<String> findWords(char[][] board, String[] words) {
        List<String> out = new ArrayList<>();
        for (String w : words) if (exists(board, w)) out.add(w);
        return out;
    }

    private boolean exists(char[][] board, String w) {
        boolean[][] used = new boolean[board.length][board[0].length];
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++)
                if (dfs(board, w, 0, r, c, used)) return true;
        return false;
    }

    private boolean dfs(char[][] board, String w, int k, int r, int c, boolean[][] used) {
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;
        if (used[r][c] || board[r][c] != w.charAt(k)) return false;
        if (k == w.length() - 1) return true;
        used[r][c] = true;
        boolean ok = dfs(board, w, k + 1, r + 1, c, used) || dfs(board, w, k + 1, r - 1, c, used)
                || dfs(board, w, k + 1, r, c + 1, used) || dfs(board, w, k + 1, r, c - 1, used);
        used[r][c] = false;
        return ok;
    }
}
