class Brute {
    // Builds every path of distinct adjacent cells with exactly word.length() cells, using a
    // separate visited array, and compares the spelled string with the word only at the end.
    public boolean exist(char[][] board, String word) {
        boolean[][] used = new boolean[board.length][board[0].length];
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++)
                if (walk(board, word, r, c, used, new StringBuilder())) return true;
        return false;
    }

    private boolean walk(char[][] board, String word, int r, int c, boolean[][] used, StringBuilder spelled) {
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length || used[r][c]) return false;
        used[r][c] = true;
        spelled.append(board[r][c]);
        boolean ok = spelled.length() == word.length()
                ? spelled.toString().equals(word)
                : walk(board, word, r + 1, c, used, spelled) || walk(board, word, r - 1, c, used, spelled)
                  || walk(board, word, r, c + 1, used, spelled) || walk(board, word, r, c - 1, used, spelled);
        spelled.deleteCharAt(spelled.length() - 1);
        used[r][c] = false;
        return ok;
    }
}
