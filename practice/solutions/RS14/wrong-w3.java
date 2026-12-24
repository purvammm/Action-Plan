// Wrong version w3 of RS14: Stopping at more than three (generated from the reference by tools/run-java.mjs)
import java.util.*;

class StationIndex {
    // Invariant: the trie holds exactly the distinct names added so far, each at the node of its
    // last character. Children are indexed space first, then a to z, which is the order of
    // String.compareTo for these characters, so a walk that takes a node's own name before its
    // children meets the names below any node in increasing order.
    private static final class Node {
        final Node[] next = new Node[27];          // index 0 is the space, 1 to 26 are 'a' to 'z'
        String name;                               // the station whose name ends here, or null
    }

    private final Node root = new Node();

    public StationIndex(String[] names) {
        for (String name : names) insert(name);
    }

    public boolean addStation(String name) {
        boolean added = insert(name);              // false: the name was already stored
        return added;
    }

    public List<String> suggest(String prefix) {
        Node node = root;
        for (int i = 0; i < prefix.length() && node != null; i++) node = node.next[index(prefix.charAt(i))];
        List<String> out = new ArrayList<>();
        if (node != null) collect(node, out);      // no node: no name starts with the prefix
        return out;
    }

    private boolean insert(String name) {
        Node node = root;
        for (int i = 0; i < name.length(); i++) {
            int c = index(name.charAt(i));
            if (node.next[c] == null) node.next[c] = new Node();
            node = node.next[c];
        }
        if (node.name != null) return false;       // already stored: keep a single copy
        node.name = name;
        return true;
    }

    // Adds names from node's subtree, smallest first, until out holds three.
    private void collect(Node node, List<String> out) {
        if (node.name != null) out.add(node.name);          // a name comes before its extensions
        for (Node child : node.next) {
            if (out.size() > 3) return;              // one name too many
            if (child != null) collect(child, out);
        }
    }

    private static int index(char ch) {
        return ch == ' ' ? 0 : ch - 'a' + 1;       // the space (code 32) sorts before 'a' (97)
    }

}
