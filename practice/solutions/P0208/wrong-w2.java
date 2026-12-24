// Wrong version w2 of P0208: Creating a child even when one exists (generated from the reference by tools/run-java.mjs)
class Trie {
    // Invariant: a string s has been inserted exactly when the path that spells s from the root
    // exists and ends at a node marked isWord; every path that exists spells a prefix of some
    // inserted word.
    private static final class Node {
        final Node[] next = new Node[26];          // one slot per letter, 'a' at index 0
        boolean isWord;                            // an inserted word ends at this node
    }

    private final Node root = new Node();

    public Trie() {
    }

    public void insert(String word) {
        Node node = root;
        for (int i = 0; i < word.length(); i++) {
            int c = word.charAt(i) - 'a';
            node.next[c] = new Node();                             // replaces any existing child
            node = node.next[c];
        }
        node.isWord = true;
    }

    public boolean search(String word) {
        Node node = walk(word);
        return node != null && node.isWord;        // the path must end at a word, not just exist
    }

    public boolean startsWith(String prefix) {
        return walk(prefix) != null;               // every existing path is a prefix of some word
    }

    // Follows s from the root; returns the node it reaches, or null if the path leaves the trie.
    private Node walk(String s) {
        Node node = root;
        for (int i = 0; i < s.length() && node != null; i++) node = node.next[s.charAt(i) - 'a'];
        return node;
    }
}
