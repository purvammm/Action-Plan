// Wrong version w3 of P0211: A dot that does not use up its position (generated from the reference by tools/run-java.mjs)
class WordDictionary {
    // Invariant: the trie holds exactly the added words: every path spells a prefix of an added
    // word, and isWord marks the nodes where added words end.
    private static final class Node {
        final Node[] next = new Node[26];
        boolean isWord;
    }

    private final Node root = new Node();

    public WordDictionary() {
    }

    public void addWord(String word) {
        Node node = root;
        for (int i = 0; i < word.length(); i++) {
            int c = word.charAt(i) - 'a';
            if (node.next[c] == null) node.next[c] = new Node();
            node = node.next[c];
        }
        node.isWord = true;
    }

    public boolean search(String word) {
        return matches(root, word, 0);
    }

    // True when some added word spells node's path followed by a string that matches word[i..].
    private boolean matches(Node node, String word, int i) {
        if (i == word.length()) return node.isWord;              // the pattern is used up: a word must end here
        char ch = word.charAt(i);
        if (ch != '.') {
            Node child = node.next[ch - 'a'];                     // a letter allows one child
            return child != null && matches(child, word, i + 1);
        }
        for (Node child : node.next)                              // a dot: try every letter
            if (child != null && matches(child, word, i)) return true;      // the dot is never used up
        return false;                                             // no child completes the pattern
    }
}
