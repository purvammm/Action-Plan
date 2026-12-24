// Lesson 16.1 · How many nodes do three station names need in a trie?
// Run: java --source 21 NodeCount.java
public class NodeCount {
    static final class Node { final Node[] next = new Node[26]; boolean isWord; }

    public static void main(String[] args) {
        Node root = new Node();
        int nodes = 1;                                   // the root
        for (String name : new String[]{"bhopal", "bhuj", "bhusawal"}) {
            Node n = root;
            for (char ch : name.toCharArray()) {
                int c = ch - 'a';
                if (n.next[c] == null) { n.next[c] = new Node(); nodes++; }
                n = n.next[c];
            }
            n.isWord = true;
            System.out.println("after " + name + ": " + nodes + " nodes");
        }
    }
}
