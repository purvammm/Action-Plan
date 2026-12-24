import java.util.*;

// Prefix-driven queries on a trie of lower-case words: walk to the prefix's node in O(L), then do
// only the exploration the question needs below it.
// Invariant of every walk below a node: visiting a node's own word before its children, and the
// children from 'a' to 'z', visits the words below that node in increasing (String.compareTo) order.
class PrefixTrie {
    static final class Node {
        final Node[] next = new Node[26];
        boolean isWord;
    }

    final Node root = new Node();

    void insert(String w) {
        Node n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) n.next[c] = new Node();
            n = n.next[c];
        }
        n.isWord = true;
    }

    // The node for prefix p, or null once the walk leaves the trie.
    Node walk(String p) {
        Node n = root;
        for (int i = 0; i < p.length() && n != null; i++) n = n.next[p.charAt(i) - 'a'];
        return n;
    }

    // Up to k words below node, smallest first (path holds node's prefix). Stops as soon as k are found.
    static void collect(Node node, StringBuilder path, int k, List<String> out) {
        if (out.size() == k) return;
        if (node.isWord) out.add(path.toString());            // a word before the words that extend it
        for (char c = 'a'; c <= 'z'; c++) {
            Node child = node.next[c - 'a'];
            if (child == null) continue;
            path.append(c);
            collect(child, path, k, out);
            path.deleteCharAt(path.length() - 1);              // un-choose: restore the prefix
        }
    }

    // The shortest stored word that is a prefix of word, or word itself (Replace Words).
    String shortestRoot(String word) {
        Node n = root;
        for (int i = 0; i < word.length(); i++) {
            n = n.next[word.charAt(i) - 'a'];
            if (n == null) return word;                       // no stored prefix continues
            if (n.isWord) return word.substring(0, i + 1);    // the first word end is the shortest
        }
        return word;
    }

    // Does some stored word match pattern[i..] below node? A '.' matches any one letter.
    static boolean matches(Node node, String pattern, int i) {
        if (i == pattern.length()) return node.isWord;        // the pattern is used up: a word must end here
        char p = pattern.charAt(i);
        if (p != '.') {
            Node child = node.next[p - 'a'];
            return child != null && matches(child, pattern, i + 1);
        }
        for (Node child : node.next)                         // a dot: try every child, stop at the first success
            if (child != null && matches(child, pattern, i + 1)) return true;
        return false;                                         // only after every branch has failed
    }

    // The longest word whose every prefix is a stored word, smallest on ties (Longest Word in Dictionary).
    String longestBuildable() {
        String[] best = {""};
        dfsWords(root, new StringBuilder(), best);
        return best[0];
    }

    private static void dfsWords(Node node, StringBuilder path, String[] best) {
        if (path.length() > best[0].length()) best[0] = path.toString();   // strict: the earlier, smaller one wins ties
        for (int c = 0; c < 26; c++) {
            Node child = node.next[c];
            if (child == null || !child.isWord) continue;     // descend only through word ends
            path.append((char) ('a' + c));
            dfsWords(child, path, best);
            path.deleteCharAt(path.length() - 1);
        }
    }
}
