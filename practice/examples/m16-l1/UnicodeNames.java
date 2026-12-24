import java.util.*;

// Lesson 16.1 · A station name in Devanagari in a trie with 26 array slots, and in one with HashMap children.
// Run: java --source 21 UnicodeNames.java
public class UnicodeNames {
    static final class ArrayNode { final ArrayNode[] next = new ArrayNode[26]; }
    static final class MapNode { final Map<Character, MapNode> next = new HashMap<>(); boolean isWord; }

    public static void main(String[] args) {
        String name = "\u092d\u094b\u092a\u093e\u0932";           // Bhopal in Devanagari
        System.out.println("length() = " + name.length() + ", first char = U+" + Integer.toHexString(name.charAt(0)).toUpperCase()
                + ", first char - 'a' = " + (name.charAt(0) - 'a'));
        try {
            ArrayNode n = new ArrayNode();
            for (int i = 0; i < name.length(); i++) {
                int c = name.charAt(i) - 'a';
                if (n.next[c] == null) n.next[c] = new ArrayNode();
                n = n.next[c];
            }
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("array of 26: " + e.getMessage());
        }
        MapNode root = new MapNode(), n = root;
        for (int i = 0; i < name.length(); i++) n = n.next.computeIfAbsent(name.charAt(i), k -> new MapNode());
        n.isWord = true;
        System.out.println("HashMap children: stored, the root has " + root.next.size() + " child");
    }
}
