import java.util.*;

// Lesson 16.1 · A trie of Rail Saathi station names: insert, search, prefix search and counting the
// stations that start with a prefix. Children are an array of 26, indexed by c - 'a'.
// Run: java --source 21 StationTrie.java
public class StationTrie {
    static final class Node {
        final Node[] next = new Node[26];
        boolean isWord;        // a stored name ends exactly here
        int pass;              // how many stored names pass through this node (have this prefix)
    }

    final Node root = new Node();
    int nodes = 1;             // the root, the empty prefix

    // Returns false, and changes nothing, if the name is already stored.
    boolean insert(String name) {
        if (contains(name)) return false;           // so that pass counts each name once
        Node n = root;
        n.pass++;
        for (int i = 0; i < name.length(); i++) {
            int c = name.charAt(i) - 'a';
            if (n.next[c] == null) { n.next[c] = new Node(); nodes++; }
            n = n.next[c];
            n.pass++;
        }
        n.isWord = true;
        return true;
    }

    Node walk(String s) {                           // the node for prefix s, or null
        Node n = root;
        for (int i = 0; i < s.length() && n != null; i++) n = n.next[s.charAt(i) - 'a'];
        return n;
    }

    boolean contains(String name) { Node n = walk(name); return n != null && n.isWord; }
    boolean startsWith(String prefix) { return walk(prefix) != null; }
    int countPrefix(String prefix) { Node n = walk(prefix); return n == null ? 0 : n.pass; }

    public static void main(String[] args) {
        String[] stations = {"pune", "punalur", "puri", "purna", "patna", "palanpur", "palghar", "panvel",
                             "bhopal", "bhuj", "bhusawal", "bhind", "bhilai", "bina", "bikaner", "bilaspur"};
        StationTrie t = new StationTrie();
        int letters = 0;
        for (String s : stations) { t.insert(s); letters += s.length(); }
        System.out.println(stations.length + " names, " + letters + " letters, " + t.nodes + " nodes including the root");
        for (String q : new String[]{"pune", "pun", "bhopal", "bho", "bx"})
            System.out.println("contains(\"" + q + "\") = " + t.contains(q) + ", startsWith(\"" + q + "\") = " + t.startsWith(q));
        for (String p : new String[]{"pu", "pa", "bh", "bi", "b", "", "x"})
            System.out.println("countPrefix(\"" + p + "\") = " + t.countPrefix(p));
        System.out.println("insert(\"pune\") again: " + t.insert("pune") + ", countPrefix(\"pu\") = " + t.countPrefix("pu") + ", nodes " + t.nodes);
    }
}
