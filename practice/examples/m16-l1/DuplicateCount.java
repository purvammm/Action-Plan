// Lesson 16.1 · Prefix counters and a name inserted twice.
// Run: java --source 21 DuplicateCount.java
public class DuplicateCount {
    static final class Node { final Node[] next = new Node[26]; boolean isWord; int pass; }

    static boolean contains(Node root, String w) {
        Node n = root;
        for (int i = 0; i < w.length() && n != null; i++) n = n.next[w.charAt(i) - 'a'];
        return n != null && n.isWord;
    }

    static void insert(Node root, String w, boolean buggy) {
        if (!buggy && contains(root, w)) return;         // the fix: a stored name is not counted again
        Node n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) n.next[c] = new Node();
            n = n.next[c];
            n.pass++;
        }
        n.isWord = true;
    }

    public static void main(String[] args) {
        for (boolean buggy : new boolean[]{true, false}) {
            Node root = new Node();
            for (String w : new String[]{"kota", "kochi", "kota"}) insert(root, w, buggy);
            System.out.println((buggy ? "buggy" : "fixed") + ": stations starting with \"ko\" = " + root.next['k' - 'a'].next['o' - 'a'].pass);
        }
    }
}
