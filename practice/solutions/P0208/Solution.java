class Trie {
    // Invariant: a string s has been inserted exactly when the path that spells s from the root
    // exists and ends at a node marked isWord; every path that exists spells a prefix of some
    // inserted word.
    private static final class Node {
        final Node[] next = new Node[26];          // one slot per letter, 'a' at index 0
        boolean isWord;                            // an inserted word ends at this node
    }

    private final Node root = new Node();
    private int nodes = 1; // @trace

    public Trie() {
    }

    public void insert(String word) {
        Node node = root;
        int created = 0; // @trace
        for (int i = 0; i < word.length(); i++) {
            int c = word.charAt(i) - 'a';
            if (node.next[c] == null) created++; // @trace
            if (node.next[c] == null) node.next[c] = new Node();   // create only the missing nodes
            node = node.next[c];
        }
        node.isWord = true;
        nodes += created; // @trace
        Trace.row("call", "insert(\"" + word + "\")", "path found", true, "word ends there", true, "new nodes", created, "nodes in the trie", nodes, "returns", ""); // @trace
    }

    public boolean search(String word) {
        Node node = walk(word);
        Trace.row("call", "search(\"" + word + "\")", "path found", node != null, "word ends there", node != null && node.isWord, "new nodes", "", "nodes in the trie", nodes, "returns", node != null && node.isWord); // @trace
        return node != null && node.isWord;        // the path must end at a word, not just exist
    }

    public boolean startsWith(String prefix) {
        Trace.row("call", "startsWith(\"" + prefix + "\")", "path found", walk(prefix) != null, "word ends there", walk(prefix) != null && walk(prefix).isWord, "new nodes", "", "nodes in the trie", nodes, "returns", walk(prefix) != null); // @trace
        return walk(prefix) != null;               // every existing path is a prefix of some word
    }

    // Follows s from the root; returns the node it reaches, or null if the path leaves the trie.
    private Node walk(String s) {
        Node node = root;
        for (int i = 0; i < s.length() && node != null; i++) node = node.next[s.charAt(i) - 'a'];
        return node;
    }
}
