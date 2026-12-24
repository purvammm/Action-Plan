import java.util.*;

// Lab M16 · Three ways to back the station search box, measured on 20 000 generated station names:
// a trie with 27-slot arrays (Station Autocomplete's design), a trie with TreeMap children, and a
// TreeSet<String> that answers with ceiling(prefix) and the next names. Memory is the growth of the
// used heap after garbage collection, so it is approximate; times vary from run to run.
// Run: java --source 21 TrieMemory.java
public class TrieMemory {
    static final class ArrayNode { final ArrayNode[] next = new ArrayNode[27]; String name; }
    static final class MapNode { TreeMap<Character, MapNode> next; String name; }

    static int arrayNodes, mapNodes;

    static int index(char ch) { return ch == ' ' ? 0 : ch - 'a' + 1; }

    static void add(ArrayNode root, String s) {
        ArrayNode n = root;
        for (int i = 0; i < s.length(); i++) {
            int c = index(s.charAt(i));
            if (n.next[c] == null) { n.next[c] = new ArrayNode(); arrayNodes++; }
            n = n.next[c];
        }
        n.name = s;
    }

    static void add(MapNode root, String s) {
        MapNode n = root;
        for (int i = 0; i < s.length(); i++) {
            if (n.next == null) n.next = new TreeMap<>();
            MapNode child = n.next.get(s.charAt(i));
            if (child == null) { child = new MapNode(); n.next.put(s.charAt(i), child); mapNodes++; }
            n = child;
        }
        n.name = s;
    }

    static List<String> suggest(ArrayNode root, String p) {
        ArrayNode n = root;
        for (int i = 0; i < p.length() && n != null; i++) n = n.next[index(p.charAt(i))];
        List<String> out = new ArrayList<>(3);
        if (n != null) collect(n, out);
        return out;
    }

    static void collect(ArrayNode n, List<String> out) {
        if (out.size() == 3) return;
        if (n.name != null) out.add(n.name);
        for (ArrayNode c : n.next) if (c != null) collect(c, out);
    }

    static List<String> suggest(MapNode root, String p) {
        MapNode n = root;
        for (int i = 0; i < p.length() && n != null; i++) n = n.next == null ? null : n.next.get(p.charAt(i));
        List<String> out = new ArrayList<>(3);
        if (n != null) collect(n, out);
        return out;
    }

    static void collect(MapNode n, List<String> out) {
        if (out.size() == 3) return;
        if (n.name != null) out.add(n.name);
        if (n.next != null) for (MapNode c : n.next.values()) collect(c, out);   // TreeMap: in key order
    }

    static List<String> suggest(TreeSet<String> set, String p) {
        List<String> out = new ArrayList<>(3);
        for (String s : set.tailSet(p, true)) {                 // names from the first one >= p, in order
            if (out.size() == 3 || !s.startsWith(p)) break;
            out.add(s);
        }
        return out;
    }

    static long used() {
        Runtime r = Runtime.getRuntime();
        for (int i = 0; i < 4; i++) {
            System.gc();
            try { Thread.sleep(80); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        return r.totalMemory() - r.freeMemory();
    }

    public static void main(String[] args) {
        String[] syl = {"ra", "ma", "pur", "na", "gar", "bad", "ganj", "kot", "gaon", "pal", "li", "ha", "deo",
                        "chan", "dra", "shi", "va", "bhi", "nand", "go", "pal", "ke", "sha", "jay", "vi", "su", "ri"};
        String[] tail = {"", "", "", " road", " junction", " cantt", " city", " town", " halt", " east", " west"};
        Random rnd = new Random(16);
        Set<String> unique = new TreeSet<>();
        while (unique.size() < 20_000) {
            StringBuilder sb = new StringBuilder();
            int parts = 2 + rnd.nextInt(3);
            for (int i = 0; i < parts; i++) sb.append(syl[rnd.nextInt(syl.length)]);
            sb.append(tail[rnd.nextInt(tail.length)]);
            unique.add(sb.toString());
        }
        String[] names = unique.toArray(new String[0]);
        unique = null;                                             // so that it is not counted below
        Collections.shuffle(Arrays.asList(names), new Random(14));
        long chars = 0;
        for (String s : names) chars += s.length();
        String[] prefixes = new String[100_000];
        for (int i = 0; i < prefixes.length; i++) {
            String s = names[rnd.nextInt(names.length)];
            prefixes[i] = s.substring(0, Math.min(s.length(), 1 + rnd.nextInt(4)));
        }
        System.out.printf("%,d station names, %,d characters%n", names.length, chars);

        long u0 = used();
        long t0 = System.nanoTime();
        ArrayNode trie = new ArrayNode();
        for (String s : names) add(trie, s);
        long build1 = System.nanoTime() - t0;
        long u1 = used();
        t0 = System.nanoTime();
        MapNode mapTrie = new MapNode();
        for (String s : names) add(mapTrie, s);
        long build2 = System.nanoTime() - t0;
        long u2 = used();
        t0 = System.nanoTime();
        TreeSet<String> set = new TreeSet<>();
        for (String s : names) set.add(s);
        long build3 = System.nanoTime() - t0;
        long u3 = used();

        long q0 = System.nanoTime(); int n1 = 0;
        for (String p : prefixes) n1 += suggest(trie, p).size();
        long q1 = System.nanoTime(); int n2 = 0;
        for (String p : prefixes) n2 += suggest(mapTrie, p).size();
        long q2 = System.nanoTime(); int n3 = 0;
        for (String p : prefixes) n3 += suggest(set, p).size();
        long q3 = System.nanoTime();

        System.out.printf("trie, 27-slot arrays:   %,7d nodes, about %5.1f MB, built in %4d ms, 100,000 suggestions in %4d ms%n",
                arrayNodes + 1, (u1 - u0) / 1e6, build1 / 1_000_000, (q1 - q0) / 1_000_000);
        System.out.printf("trie, TreeMap children: %,7d nodes, about %5.1f MB, built in %4d ms, 100,000 suggestions in %4d ms%n",
                mapNodes + 1, (u2 - u1) / 1e6, build2 / 1_000_000, (q2 - q1) / 1_000_000);
        System.out.printf("TreeSet<String>:        %,7d names, about %5.1f MB, built in %4d ms, 100,000 suggestions in %4d ms%n",
                set.size(), (u3 - u2) / 1e6, build3 / 1_000_000, (q3 - q2) / 1_000_000);
        boolean same = true;
        for (int i = 0; i < 2_000; i++) {
            List<String> a = suggest(trie, prefixes[i]);
            same &= a.equals(suggest(mapTrie, prefixes[i])) && a.equals(suggest(set, prefixes[i]));
        }
        System.out.println("the three give the same suggestions: " + same + " (" + n1 + " " + n2 + " " + n3 + ")");
    }
}
