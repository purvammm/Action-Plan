import java.util.*;

class Solution {
    private static final class Node {
        final Node[] next = new Node[26];
        int children;                              // how many entries of next are not null
        String word;                               // the word that ends here, until it is found
    }

    private final StringBuilder path = new StringBuilder(); // @trace

    public List<String> findWords(char[][] board, String[] words) {
        Node root = new Node();
        for (String w : words) {                   // one trie for all the words
            Node node = root;
            for (int i = 0; i < w.length(); i++) {
                int c = w.charAt(i) - 'a';
                if (node.next[c] == null) { node.next[c] = new Node(); node.children++; }
                node = node.next[c];
            }
            node.word = w;
        }
        List<String> found = new ArrayList<>();
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++) dfs(board, r, c, root, found);
        return found;
    }

    // Invariant: parent is the trie node of the letters on the current path, whose cells are marked
    // '#'; a cell is entered only if the path plus its letter is a prefix of a word not yet found.
    private void dfs(char[][] board, int r, int c, Node parent, List<String> found) {
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return;
        char ch = board[r][c];
        if (ch == '#') return;                     // already on this path
        Node node = parent.next[ch - 'a'];
        if (node == null) return;                  // no remaining word continues this way
        path.append(ch); // @trace
        if (node.word != null) {
            found.add(node.word);
            node.word = null;                      // report each word once
        }
        Trace.row("cell", "(" + r + ", " + c + ")", "path", path.toString(), "found so far", new ArrayList<>(found)); // @trace
        board[r][c] = '#';                         // choose this cell
        dfs(board, r + 1, c, node, found);         // explore the four neighbours
        dfs(board, r - 1, c, node, found);
        dfs(board, r, c + 1, node, found);
        dfs(board, r, c - 1, node, found);
        board[r][c] = ch;                          // un-choose
        path.setLength(path.length() - 1); // @trace
        if (node.word == null && node.children == 0) {   // nothing left to find below: prune
            parent.next[ch - 'a'] = null;
            parent.children--;
        }
    }
}
