import java.util.*;

// Lesson 16.2 · Collecting the names below "ma" with a depth-first search over the children:
// array children, TreeMap children and HashMap children.
// Run: java --source 21 HashMapOrder.java
public class HashMapOrder {
    static final class Node {
        final Map<Character, Node> next;
        boolean isWord;
        Node(Map<Character, Node> next) { this.next = next; }
    }

    static void insert(Node root, String w, boolean tree) {
        Node n = root;
        for (char c : w.toCharArray()) n = n.next.computeIfAbsent(c, k -> new Node(tree ? new TreeMap<>() : new HashMap<>()));
        n.isWord = true;
    }

    static void collect(Node n, StringBuilder path, List<String> out) {
        if (n.isWord) out.add(path.toString());
        for (Map.Entry<Character, Node> e : n.next.entrySet()) {
            path.append(e.getKey());
            collect(e.getValue(), path, out);
            path.deleteCharAt(path.length() - 1);
        }
    }

    public static void main(String[] args) {
        String[] names = {"mumbai", "madurai", "mathura", "mau", "manmad"};
        for (boolean tree : new boolean[]{false, true}) {
            Node root = new Node(tree ? new TreeMap<>() : new HashMap<>());
            for (String s : names) insert(root, s, tree);
            Node ma = root.next.get('m').next.get('a');
            List<String> out = new ArrayList<>();
            collect(ma, new StringBuilder("ma"), out);
            System.out.println((tree ? "TreeMap children: " : "HashMap children: ") + out);
        }
        List<String> sorted = new ArrayList<>(List.of(names));
        sorted.removeIf(s -> !s.startsWith("ma"));
        Collections.sort(sorted);
        System.out.println("sorted:           " + sorted);
    }
}
