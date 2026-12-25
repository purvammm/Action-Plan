// Builds SangamEats' suggestion index for Bengaluru from a seeded day of searches, as the nightly job does:
// drop personal data, aggregate, apply a threshold and a blocklist, mine aliases, build a trie with the top 5
// at every node; then measure it, answer some prefixes and blend a trend.
// Run: java Autocomplete.java   (SearchLog.java, Trie.java and Hinglish.java sit in the same folder)
import java.util.*;

public class Autocomplete {
    static final int MIN_SEARCHES = 20;
    static final Set<String> BLOCKED = Set.of("hack", "scam");           // printable stand-ins for the real blocklist

    public static void main(String[] args) throws Exception {
        String[] all = SearchLog.phrases();
        var rnd = new Random(2026);

        // 1. Ingestion: a search that looks like a phone number or an e-mail address is never stored for suggestions.
        var typedCount = new HashMap<String, Integer>();
        var meant = new HashMap<String, Map<Integer, Integer>>();   // typed key -> phrase chosen -> searches
        int[] kept = new int[2];                                    // searches kept, searches dropped as personal data
        SearchLog.forEachSearch(all, rnd, (typed, phrase) -> {
            if (typed.matches(".*\\d{6,}.*") || typed.contains("@")) { kept[1]++; return; }
            kept[0]++;
            typedCount.merge(typed, 1, Integer::sum);
            meant.computeIfAbsent(Hinglish.key(typed), k -> new HashMap<>()).merge(phrase, 1, Integer::sum);
        });

        // 2. Aggregation: drop rare keys and blocked words; a key that 80% of its searchers resolve to one phrase
        //    counts for that phrase, and becomes an alias when it is not simply a prefix of the phrase's key.
        long[] weight = new long[all.length];
        var aliases = new TreeMap<String, Integer>();
        int rare = 0, blocked = 0;
        for (var e : meant.entrySet()) {
            String key = e.getKey();
            int total = e.getValue().values().stream().mapToInt(Integer::intValue).sum();
            if (total < MIN_SEARCHES) { rare++; continue; }
            if (Arrays.stream(key.split(" ")).anyMatch(BLOCKED::contains)) { blocked++; continue; }
            var top = Collections.max(e.getValue().entrySet(), Map.Entry.comparingByValue());
            if (top.getKey() < 0 || top.getValue() < 0.8 * total) continue;
            weight[top.getKey()] += total;
            if (!Hinglish.key(all[top.getKey()]).startsWith(key)) aliases.put(key, top.getKey());
        }
        System.out.printf("Search log: %,d searches in Bengaluru over %,d phrases; %,d distinct typed strings%n", kept[0] + kept[1], all.length, typedCount.size());
        System.out.printf("Ingestion: %d searches dropped because they look like a phone number or an e-mail address%n", kept[1]);
        System.out.printf("Aggregation: %,d keys with fewer than %d searches dropped as noise, %d keys blocked%n", rare, MIN_SEARCHES, blocked);
        System.out.printf("Aliases mined from typed-then-chosen pairs: %,d (for example \"chicken biriyani\" -> \"%s\")%n", aliases.size(), all[aliases.get("chicken biriyani")]);

        // 3. Build the index and measure it.
        boolean[] isVeg = new boolean[all.length];
        for (int i = 0; i < all.length; i++) isVeg[i] = SearchLog.VEG.contains(all[i]);
        long before = usedHeap();
        var trie = new Trie(weight, isVeg);
        for (int i = 0; i < all.length; i++) for (String k : keys(all[i])) trie.insert(k, i);
        aliases.forEach((alias, id) -> keys(alias).forEach(k -> trie.insert(k, id)));
        trie.computeTop();
        long bytes = usedHeap() - before;
        System.out.printf("Trie: %,d nodes for %,d suggestions (indexed from every word) and %,d aliases; the top %d and the top %d vegetarian at every node%n",
                trie.nodes, all.length, aliases.size(), Trie.K, Trie.K);
        long[] parts = trie.layout();
        long sum = Arrays.stream(parts).sum();
        System.out.printf("Memory by the object layout: %.2f MB = nodes %.2f + child arrays %.2f + end lists %.2f + top-5 lists %.2f + vegetarian lists %.2f%n",
                sum / 1e6, parts[0] / 1e6, parts[1] / 1e6, parts[2] / 1e6, parts[3] / 1e6, parts[4] / 1e6);
        System.out.printf("  about %d bytes a node and %,d bytes a suggestion; the heap grew by %.1f MB during the build (measured)%n",
                sum / trie.nodes, sum / all.length, bytes / 1e6);
        System.out.printf("Path compression (a radix trie) would keep %,d of the %,d nodes%n", trie.radixNodes(), trie.nodes);

        String[] sample = typedCount.keySet().toArray(String[]::new);
        long[] t = new long[1_000_000];
        for (int round = 0; round < 2; round++)                     // the first round warms up the JIT
            for (int q = 0; q < t.length; q++) {
                String s = sample[rnd.nextInt(sample.length)];
                String prefix = s.substring(0, 1 + rnd.nextInt(Math.min(10, s.length())));
                long a = System.nanoTime();
                lookup(trie, weight, prefix, false);
                t[q] = System.nanoTime() - a;
            }
        Arrays.sort(t);
        System.out.printf("Lookups (normalise the prefix, walk, read the top 5): p50 %d ns, p99 %d ns, over %,d prefixes%n%n", t[t.length / 2], t[t.length * 99 / 100], t.length);

        // 4. Suggestions as the app would show them.
        for (String p : List.of("b", "bir", "biriy", "बिर", "pane", "panner t", "dosa", "9876", "free biryani h"))
            System.out.printf("  %-16s %s%n", "\"" + p + "\"", show(all, lookup(trie, weight, p, false), p));
        System.out.printf("  %-16s %s%n", "\"bir\", veg only", show(all, lookup(trie, weight, "bir", true), "bir"));

        // 5. Freshness: the last 30 minutes of the T20 final, when "pizza combo" is a fifth of all searches.
        //    At query time the daily top 5 for "p" meets the trending phrases under "p", ranked by a blended weight.
        int pizza = Arrays.asList(all).indexOf("pizza combo");
        long recent = 0;
        for (int s = 0; s < 20_000; s++) if (rnd.nextDouble() < 0.20) recent++;
        long[] blended = weight.clone();
        blended[pizza] += recent * 48;                              // 48 half-hours a day: a daily-rate equivalent
        var candidates = new LinkedHashSet<Integer>();
        for (int id : trie.suggest("p", false)) candidates.add(id);
        if (keys(all[pizza]).stream().anyMatch(k -> k.startsWith("p"))) candidates.add(pizza);
        int[] blend = candidates.stream().sorted((a, b) -> Long.compare(blended[b], blended[a])).limit(Trie.K).mapToInt(Integer::intValue).toArray();
        System.out.printf("%n  %-16s %s%n", "\"p\", daily index", show(all, trie.suggest("p", false), "p"));
        System.out.printf("  %-16s %s%n", "\"p\", trending", show(all, blend, "p"));
        System.out.printf("  (pizza combo: %,d searches in the daily log, %,d in the last 30 minutes)%n", weight[pizza], recent);
    }

    // A phrase is found from the start of any of its words except "near": "chicken biryani" also under "biryani".
    static List<String> keys(String phrase) {
        String[] w = Hinglish.key(phrase).split(" ");
        var out = new ArrayList<String>();
        for (int i = 0; i < w.length; i++) if (i == 0 || !w[i].equals("near")) out.add(String.join(" ", Arrays.copyOfRange(w, i, w.length)));
        return out;
    }

    // Folding "ee" to "i" is not prefix-stable: "pane" is on its way to "paneer", whose key is "panir". A key that
    // ends in half of a folded pair is also read the other way, and the two lists are merged.
    static List<String> readings(String key) {
        char last = key.isEmpty() ? ' ' : key.charAt(key.length() - 1);
        if (last != 'e' && last != 'o') return List.of(key);
        return List.of(key, key.substring(0, key.length() - 1) + (last == 'e' ? 'i' : 'u'));
    }

    static int[] lookup(Trie trie, long[] weight, String typed, boolean vegOnly) {
        List<String> r = readings(Hinglish.key(typed));
        if (r.size() == 1) return trie.suggest(r.get(0), vegOnly);
        var ids = new LinkedHashSet<Integer>();
        for (String k : r) for (int id : trie.suggest(k, vegOnly)) ids.add(id);
        return ids.stream().sorted((a, b) -> Long.compare(weight[b], weight[a])).limit(Trie.K).mapToInt(Integer::intValue).toArray();
    }

    static String show(String[] all, int[] ids, String typed) {
        if (ids.length == 0) return "(no suggestions)";
        var sb = new StringJoiner(" · ");
        for (int id : ids) sb.add(all[id]);
        List<String> r = readings(Hinglish.key(typed));
        boolean direct = keys(all[ids[0]]).stream().anyMatch(k -> r.stream().anyMatch(k::startsWith));
        return sb + (direct ? "" : "   (through an alias)");
    }

    static long usedHeap() throws InterruptedException {
        for (int i = 0; i < 3; i++) { System.gc(); Thread.sleep(50); }
        return Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory();
    }
}
