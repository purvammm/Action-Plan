import java.util.*;

// A trie that steers a depth-first search. The board is a graph: vertex v carries letter[v] and
// touches the vertices in adj[v]. (On a grid, the neighbours of a cell are the four cells next to
// it, checked against the borders, and a cell is marked on the path by overwriting its letter.)
// Invariant of dfs(v, parent): the letters on the current path, ending with letter[v], spell the
// prefix of the trie node reached from parent, and every vertex on the path is marked onPath.
class TrieSearch {
    static final class Node {
        final Node[] next = new Node[26];
        String word;                          // the stored word that ends here; null once reported
        int children;                         // live children, for pruning finished branches
    }

    final Node root = new Node();

    void insert(String w) {
        Node n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) { n.next[c] = new Node(); n.children++; }
            n = n.next[c];
        }
        n.word = w;
    }

    List<String> findAll(char[] letter, int[][] adj) {
        List<String> found = new ArrayList<>();
        boolean[] onPath = new boolean[letter.length];
        for (int v = 0; v < letter.length; v++) dfs(v, root, letter, adj, onPath, found);
        return found;
    }

    private void dfs(int v, Node parent, char[] letter, int[][] adj, boolean[] onPath, List<String> found) {
        if (onPath[v]) return;                                   // check the mark before reading the trie
        int c = letter[v] - 'a';
        Node node = parent.next[c];
        if (node == null) return;                                // prune: no stored word continues this way
        if (node.word != null) { found.add(node.word); node.word = null; }   // report each word once
        onPath[v] = true;                                        // choose
        for (int u : adj[v]) dfs(u, node, letter, adj, onPath, found);   // explore
        onPath[v] = false;                                       // un-choose
        if (node.word == null && node.children == 0) {           // nothing left below: drop the branch
            parent.next[c] = null;
            parent.children--;
        }
    }
}

// A binary trie over non-negative ints, highest bit first (Maximum XOR of Two Numbers, LeetCode 421).
// Invariant: deciding the bits from the top, a 1 at bit b is worth more than all lower bits together,
// so taking the opposite bit whenever it exists gives the largest XOR. O(31) per insert and query.
class BinaryTrie {
    private static final int BITS = 31;
    private static final class Node { final Node[] child = new Node[2]; }
    private final Node root = new Node();
    private boolean empty = true;

    void insert(int x) {
        Node n = root;
        for (int b = BITS - 1; b >= 0; b--) {
            int bit = (x >>> b) & 1;
            if (n.child[bit] == null) n.child[bit] = new Node();
            n = n.child[bit];
        }
        empty = false;
    }

    // The largest x ^ y over the stored y. What varies: count nodes for "how many y give x ^ y < k",
    // or delete with counts for a changing multiset.
    int maxXor(int x) {
        if (empty) throw new IllegalStateException("no number stored");
        Node n = root;
        int result = 0;
        for (int b = BITS - 1; b >= 0; b--) {
            int bit = (x >>> b) & 1;
            if (n.child[bit ^ 1] != null) { result |= 1 << b; n = n.child[bit ^ 1]; }
            else n = n.child[bit];
        }
        return result;
    }
}

// Longest-prefix match over 32-bit addresses: the most specific stored prefix of an address.
class PrefixTable {
    private static final class Node { final Node[] child = new Node[2]; String value; }
    private final Node root = new Node();

    void put(int prefix, int length, String value) {          // the top `length` bits of prefix
        Node n = root;
        for (int i = 0; i < length; i++) {
            int bit = (prefix >>> (31 - i)) & 1;
            if (n.child[bit] == null) n.child[bit] = new Node();
            n = n.child[bit];
        }
        n.value = value;
    }

    String longestMatch(int address) {                         // null if no prefix matches
        Node n = root;
        String best = root.value;
        for (int i = 0; i < 32; i++) {
            n = n.child[(address >>> (31 - i)) & 1];
            if (n == null) break;
            if (n.value != null) best = n.value;               // a longer match replaces a shorter one
        }
        return best;
    }
}
