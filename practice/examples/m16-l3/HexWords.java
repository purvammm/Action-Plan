import java.util.*;

// Lesson 16.3 · A trie steering a depth-first search. Rail Saathi's in-train game shows seven letter
// tiles in a flower: tile 0 in the middle, tiles 1 to 6 around it. A word is traced through tiles that
// touch, using each tile at most once. One search from every tile, carrying the trie node of the letters
// so far, finds every dictionary word at once; it is compared with one search per word.
// Run: java --source 21 HexWords.java
public class HexWords {
    static final class Node {
        final Node[] next = new Node[26];
        String word;                       // the stored word that ends here, or null
        int children;
    }

    static final char[] LETTER = {'a', 'r', 'i', 'n', 't', 's', 'l'};
    static final int[][] ADJ = new int[7][];
    static {
        ADJ[0] = new int[]{1, 2, 3, 4, 5, 6};                  // the middle tile touches all six
        for (int i = 1; i <= 6; i++) ADJ[i] = new int[]{i == 1 ? 6 : i - 1, i == 6 ? 1 : i + 1, 0};
    }

    static int entered, pruned;

    static void insert(Node root, String w) {
        Node n = root;
        for (char ch : w.toCharArray()) {
            int c = ch - 'a';
            if (n.next[c] == null) { n.next[c] = new Node(); n.children++; }
            n = n.next[c];
        }
        n.word = w;
    }

    static void dfs(int v, Node parent, boolean[] onPath, List<String> found) {
        if (onPath[v]) return;                                // each tile once per word
        int c = LETTER[v] - 'a';
        Node node = parent.next[c];
        if (node == null) return;                             // no word continues this way: prune
        entered++;
        if (node.word != null) { found.add(node.word); node.word = null; }   // report each word once
        onPath[v] = true;                                     // choose
        for (int u : ADJ[v]) dfs(u, node, onPath, found);     // explore
        onPath[v] = false;                                    // un-choose
        if (node.word == null && node.children == 0) { parent.next[c] = null; parent.children--; pruned++; }
    }

    // One word at a time, as a single-word search would do it.
    static boolean trace(String w, int i, int v, boolean[] onPath) {
        if (onPath[v] || LETTER[v] != w.charAt(i)) return false;
        entered++;
        if (i == w.length() - 1) return true;
        onPath[v] = true;
        for (int u : ADJ[v]) if (trace(w, i + 1, u, onPath)) { onPath[v] = false; return true; }
        onPath[v] = false;
        return false;
    }

    public static void main(String[] args) {
        String[] words = {"rain", "train", "tan", "last", "slant", "saint", "stain", "satin",
                          "rail", "nail", "snail", "tail", "lair", "sit"};
        Node root = new Node();
        for (String w : words) insert(root, w);

        List<String> found = new ArrayList<>();
        for (int v = 0; v < 7; v++) dfs(v, root, new boolean[7], found);
        Collections.sort(found);
        System.out.println("trie search finds " + found.size() + ": " + found);
        System.out.println("  tiles entered: " + entered + ", finished branches pruned: " + pruned + ", root children left: " + root.children);

        entered = 0;
        List<String> one = new ArrayList<>();
        for (String w : words) {
            boolean ok = false;
            for (int v = 0; v < 7 && !ok; v++) ok = trace(w, 0, v, new boolean[7]);
            if (ok) one.add(w);
        }
        Collections.sort(one);
        System.out.println("one search per word finds " + one.size() + ": " + one);
        System.out.println("  tiles entered: " + entered);
    }
}
