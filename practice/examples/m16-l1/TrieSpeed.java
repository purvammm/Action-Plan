import java.util.*;

// Lesson 16.1 · Timing, so the numbers vary from run to run: looking words up in a trie whose children
// are an array of 26, a HashMap made at the first child, or a HashMap sized for two children.
// Run: java --source 21 TrieSpeed.java
public class TrieSpeed {
    static final class ArrayNode { final ArrayNode[] next = new ArrayNode[26]; boolean isWord; }
    static final class MapNode { Map<Character, MapNode> next; boolean isWord; }

    static void insert(ArrayNode root, String w) {
        ArrayNode n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) n.next[c] = new ArrayNode();
            n = n.next[c];
        }
        n.isWord = true;
    }

    static void insert(MapNode root, String w, int capacity) {
        MapNode n = root;
        for (int i = 0; i < w.length(); i++) {
            char c = w.charAt(i);
            if (n.next == null) n.next = new HashMap<>(capacity);
            MapNode child = n.next.get(c);
            if (child == null) { child = new MapNode(); n.next.put(c, child); }
            n = child;
        }
        n.isWord = true;
    }

    static boolean contains(ArrayNode n, String w) {
        for (int i = 0; i < w.length() && n != null; i++) n = n.next[w.charAt(i) - 'a'];
        return n != null && n.isWord;
    }

    static boolean contains(MapNode n, String w) {
        for (int i = 0; i < w.length() && n != null; i++) n = n.next == null ? null : n.next.get(w.charAt(i));
        return n != null && n.isWord;
    }

    public static void main(String[] args) {
        Random rnd = new Random(16);
        String[] words = new String[100_000];
        for (int i = 0; i < words.length; i++) {
            char[] w = new char[4 + rnd.nextInt(9)];
            for (int j = 0; j < w.length; j++) w[j] = (char) ('a' + rnd.nextInt(26));
            words[i] = new String(w);
        }
        ArrayNode ar = new ArrayNode();
        MapNode big = new MapNode(), small = new MapNode();
        for (String w : words) { insert(ar, w); insert(big, w, 16); insert(small, w, 2); }

        for (int round = 1; round <= 5; round++) {
            int hits = 0;
            long t0 = System.nanoTime();
            for (int rep = 0; rep < 10; rep++) for (String w : words) if (contains(ar, w)) hits++;
            long t1 = System.nanoTime();
            for (int rep = 0; rep < 10; rep++) for (String w : words) if (contains(big, w)) hits++;
            long t2 = System.nanoTime();
            for (int rep = 0; rep < 10; rep++) for (String w : words) if (contains(small, w)) hits++;
            long t3 = System.nanoTime();
            System.out.printf("round %d: 10^6 searches: array %d ms, HashMap %d ms, HashMap(2) %d ms (%d hits)%n",
                    round, (t1 - t0) / 1_000_000, (t2 - t1) / 1_000_000, (t3 - t2) / 1_000_000, hits);
        }
    }
}
