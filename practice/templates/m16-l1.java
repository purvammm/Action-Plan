import java.util.*;

// A trie of lower-case words with array children.
// Invariant: (1) every node stands for exactly one prefix, the letters on the path from the root
// (the root is the empty prefix); every prefix of a stored word has its node, and every node lies
// on the path of some stored word; (2) isWord is true exactly at the nodes whose prefix is a stored
// word; (3) pass counts the stored words that have the node's prefix. Every operation costs O(L)
// for a string of length L, however many words are stored.
class Trie {
    static final class Node {
        final Node[] next = new Node[26];       // what varies: Map<Character, Node> for large alphabets
        boolean isWord;
        int pass;
    }

    private final Node root = new Node();

    // Adds word; returns false, changing nothing, if it was already stored.
    boolean insert(String word) {
        if (contains(word)) return false;       // keeps the pass counts exact for repeated words
        Node n = root;
        n.pass++;
        for (int i = 0; i < word.length(); i++) {
            int c = word.charAt(i) - 'a';
            if (n.next[c] == null) n.next[c] = new Node();   // create only what is missing
            n = n.next[c];
            n.pass++;
        }
        n.isWord = true;
        return true;
    }

    // The node for prefix s, or null if no stored word starts with s.
    private Node walk(String s) {
        Node n = root;
        for (int i = 0; i < s.length() && n != null; i++) n = n.next[s.charAt(i) - 'a'];
        return n;
    }

    boolean contains(String word) { Node n = walk(word); return n != null && n.isWord; }   // a whole word
    boolean hasPrefix(String prefix) { return walk(prefix) != null; }                       // a path is enough
    int countPrefix(String prefix) { Node n = walk(prefix); return n == null ? 0 : n.pass; }

    // Removes word if stored. A branch that no other stored word uses is unlinked, so that every
    // node keeps lying on the path of some stored word and hasPrefix stays right.
    boolean remove(String word) {
        if (!contains(word)) return false;
        Node n = root;
        n.pass--;
        for (int i = 0; i < word.length(); i++) {
            int c = word.charAt(i) - 'a';
            if (--n.next[c].pass == 0) { n.next[c] = null; return true; }
            n = n.next[c];
        }
        n.isWord = false;
        return true;
    }
}
