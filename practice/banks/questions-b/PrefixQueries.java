// PrefixQueries.java · prefix counting over 200 000 made-up station names with a trie (array or
// HashMap children), a sorted array with binary search, a HashMap of every prefix, and a plain
// HashSet that must scan; memory from the thread's allocation counter. Then String.indexOf on a
// worst-case input against KMP.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-trie-or-hashset, ch-string-search.
// Run: java --source 21 PrefixQueries.java
import java.lang.management.ManagementFactory;
import java.util.*;

public class PrefixQueries {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static long allocated() { return MX.getCurrentThreadAllocatedBytes(); }
    static Object keep;

    static final class ArrayNode { ArrayNode[] next = new ArrayNode[26]; int below; boolean word; }
    static final class MapNode { HashMap<Character, MapNode> next = new HashMap<>(); int below; boolean word; }
    static int arrayNodes, mapNodes;

    static ArrayNode buildArrayTrie(List<String> words) {
        ArrayNode root = new ArrayNode(); arrayNodes = 1;
        for (String w : words) { ArrayNode cur = root; cur.below++;
            for (int i = 0; i < w.length(); i++) { int c = w.charAt(i) - 'a'; if (cur.next[c] == null) { cur.next[c] = new ArrayNode(); arrayNodes++; } cur = cur.next[c]; cur.below++; }
            cur.word = true; }
        return root;
    }
    static MapNode buildMapTrie(List<String> words) {
        MapNode root = new MapNode(); mapNodes = 1;
        for (String w : words) { MapNode cur = root; cur.below++;
            for (int i = 0; i < w.length(); i++) { char c = w.charAt(i); MapNode nx = cur.next.get(c); if (nx == null) { nx = new MapNode(); cur.next.put(c, nx); mapNodes++; } cur = nx; cur.below++; }
            cur.word = true; }
        return root;
    }
    static int countArray(ArrayNode root, String p) { ArrayNode cur = root; for (int i = 0; i < p.length() && cur != null; i++) cur = cur.next[p.charAt(i) - 'a']; return cur == null ? 0 : cur.below; }
    static int lowerBound(String[] a, String key) { int lo = 0, hi = a.length; while (lo < hi) { int mid = lo + (hi - lo) / 2; if (a[mid].compareTo(key) < 0) lo = mid + 1; else hi = mid; } return lo; }
    static int countSorted(String[] a, String p) { return lowerBound(a, p + '{') - lowerBound(a, p); }   // '{' comes right after 'z'
    static int countScan(Set<String> set, String p) { int c = 0; for (String w : set) if (w.startsWith(p)) c++; return c; }

    public static void main(String[] args) {
        String[] syl = {"ra", "ma", "pur", "na", "gar", "ga", "on", "ba", "da", "ab", "ad", "kan", "ko", "ta", "la", "pa", "tna", "ji", "hal", "li", "vi", "sha", "khan", "dhar", "wa", "ri", "ya", "nu", "che", "lu", "mu", "bai", "ka", "ran", "ki", "sar", "an", "ur", "ga", "sa"};
        Random rnd = new Random(131); TreeSet<String> names = new TreeSet<>();
        while (names.size() < 200_000) { StringBuilder sb = new StringBuilder(); int parts = 2 + rnd.nextInt(4); for (int i = 0; i < parts; i++) sb.append(syl[rnd.nextInt(syl.length)]); names.add(sb.toString()); }
        List<String> words = new ArrayList<>(names); Collections.shuffle(words, new Random(132));
        long chars = 0; for (String w : words) chars += w.length();
        List<String> queries = new ArrayList<>();
        for (int i = 0; i < 100_000; i++) { String w = words.get(rnd.nextInt(words.size())); queries.add(w.substring(0, 1 + rnd.nextInt(Math.min(6, w.length())))); }
        System.out.printf("-- %,d made-up station names, %,d letters in all; %,d prefix queries of 1 to 6 letters%n", words.size(), chars, queries.size());

        for (int w = 0; w < 2; w++) { buildArrayTrie(words.subList(0, 1000)); buildMapTrie(words.subList(0, 1000)); }
        long m0 = allocated(); ArrayNode at = buildArrayTrie(words); long m1 = allocated(); keep = at;
        MapNode mt = buildMapTrie(words); long m2 = allocated(); keep = mt;
        String[] sorted = words.toArray(new String[0]); Arrays.sort(sorted); long m3 = allocated(); keep = sorted;
        HashMap<String, Integer> prefixCount = new HashMap<>();
        for (String w : words) for (int i = 1; i <= w.length(); i++) prefixCount.merge(w.substring(0, i), 1, Integer::sum);
        long m4 = allocated(); keep = prefixCount;
        HashSet<String> set = new HashSet<>(words); long m5 = allocated(); keep = set;
        System.out.printf("trie, array of 26 children: %,d nodes, %.1f MB (%.0f bytes per node)%n", arrayNodes, (m1 - m0) / 1e6, (m1 - m0) / (double) arrayNodes);
        System.out.printf("trie, HashMap children:     %,d nodes, %.1f MB%n", mapNodes, (m2 - m1) / 1e6);
        System.out.printf("sorted String[] (names already in memory): %.1f MB%n", (m3 - m2) / 1e6);
        System.out.printf("HashMap of every prefix to its count: %,d keys, %.1f MB%n", prefixCount.size(), (m4 - m3) / 1e6);
        System.out.printf("HashSet<String> of the names: %.1f MB%n", (m5 - m4) / 1e6);

        long s1 = 0, s2 = 0, s3 = 0, s4 = 0;
        for (int w = 0; w < 3; w++) for (String p : queries.subList(0, 20_000)) { s1 += countArray(at, p); s2 += countSorted(sorted, p); s3 += prefixCount.getOrDefault(p, 0); }
        s1 = s2 = s3 = 0;
        long t0 = System.nanoTime(); for (String p : queries) s1 += countArray(at, p);
        long t1 = System.nanoTime(); for (String p : queries) s2 += countSorted(sorted, p);
        long t2 = System.nanoTime(); for (String p : queries) s3 += prefixCount.getOrDefault(p, 0);
        long t3 = System.nanoTime(); for (String p : queries.subList(0, 100)) s4 += countScan(set, p);
        long t4 = System.nanoTime();
        long check = 0; for (String p : queries.subList(0, 100)) check += countArray(at, p);
        System.out.printf("same counts: trie = sorted array = prefix map %b; scan of the HashSet agrees on the first 100 queries %b%n", s1 == s2 && s2 == s3, check == s4);
        System.out.printf("[timing] 100 000 queries: trie %.0f ms, sorted array %.0f ms, prefix map %.0f ms; HashSet scan %.0f ms for only 100 queries%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6, (t4 - t3) / 1e6);

        System.out.println("-- String.indexOf against KMP on a worst case: text of 1 000 000 'a', pattern of 1000 'a' then 'b'");
        String text = "a".repeat(1_000_000), pat = "a".repeat(1000) + "b";
        for (int w = 0; w < 3; w++) { "a".repeat(20_000).indexOf("a".repeat(100) + "b"); kmp("a".repeat(20_000), "a".repeat(100) + "b"); }
        long k0 = System.nanoTime(); int r1 = text.indexOf(pat); long k1 = System.nanoTime(); int r2 = kmp(text, pat); long k2 = System.nanoTime();
        System.out.printf("both report %d and %d (not found); KMP compared %,d characters, the simple search about %,d%n", r1, r2, kmpCompares, (long) (1_000_000 - 1000) * 1001);
        System.out.printf("[timing] String.indexOf %.0f ms, KMP %.1f ms%n", (k1 - k0) / 1e6, (k2 - k1) / 1e6);
        String rand = randomText(new Random(133), 1_000_000), rp = rand.substring(500_000, 500_020);
        long k3 = System.nanoTime(); int r3 = rand.indexOf(rp); long k4 = System.nanoTime(); int r4 = kmp(rand, rp); long k5 = System.nanoTime();
        System.out.printf("random text over 4 letters, a 20-letter pattern taken from position 500 000: indexOf %d, KMP %d%n", r3, r4);
        System.out.printf("[timing] random text: String.indexOf %.1f ms, KMP %.1f ms%n", (k4 - k3) / 1e6, (k5 - k4) / 1e6);
    }
    static String randomText(Random r, int n) { char[] c = new char[n]; for (int i = 0; i < n; i++) c[i] = (char) ('a' + r.nextInt(4)); return new String(c); }
    static long kmpCompares;
    static int kmp(String t, String p) {
        int m = p.length(); int[] fail = new int[m]; kmpCompares = 0;
        for (int i = 1, k = 0; i < m; i++) { while (k > 0 && p.charAt(i) != p.charAt(k)) { k = fail[k - 1]; kmpCompares++; } kmpCompares++; if (p.charAt(i) == p.charAt(k)) k++; fail[i] = k; }
        for (int i = 0, k = 0; i < t.length(); i++) { while (k > 0 && t.charAt(i) != p.charAt(k)) { k = fail[k - 1]; kmpCompares++; } kmpCompares++; if (t.charAt(i) == p.charAt(k)) k++; if (k == m) return i - m + 1; }
        return -1;
    }
}
