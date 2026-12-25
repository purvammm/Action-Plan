import java.util.*;

/**
 * LRU, LFU and a simplified W-TinyLFU replay the same seeded request stream: SangamEats menus at lunch,
 * a one-off scan by a reporting job, then dinner, when different restaurants are popular.
 * Prints each policy's hit ratio per phase and the database reads it leaves at 20,000 reads a second.
 */
public class Policies {
    static final int CAPACITY = 1_000, MENUS = 100_000, SCAN = 50_000;

    interface Policy { boolean access(int key); }          // true = hit; a miss also inserts the key

    /** LRU: LinkedHashMap in access order drops its eldest entry once it is full. */
    static Policy lru(int capacity) {
        Map<Integer, Boolean> map = new LinkedHashMap<>(capacity * 2, 0.75f, true) {
            protected boolean removeEldestEntry(Map.Entry<Integer, Boolean> eldest) { return size() > capacity; }
        };
        return key -> { if (map.get(key) != null) return true; map.put(key, true); return false; };
    }

    /** LFU: evict the entry with the fewest hits while cached (ties: the oldest of them). */
    static Policy lfu(int capacity) {
        Map<Integer, Integer> count = new HashMap<>();
        TreeMap<Integer, LinkedHashSet<Integer>> byCount = new TreeMap<>();
        return key -> {
            Integer c = count.get(key);
            if (c != null) {
                byCount.get(c).remove(key);
                if (byCount.get(c).isEmpty()) byCount.remove(c);
                count.put(key, c + 1);
                byCount.computeIfAbsent(c + 1, k -> new LinkedHashSet<>()).add(key);
                return true;
            }
            if (count.size() == capacity) {
                Map.Entry<Integer, LinkedHashSet<Integer>> lowest = byCount.firstEntry();
                int victim = lowest.getValue().iterator().next();
                lowest.getValue().remove(victim);
                if (lowest.getValue().isEmpty()) byCount.remove(lowest.getKey());
                count.remove(victim);
            }
            count.put(key, 1);
            byCount.computeIfAbsent(1, k -> new LinkedHashSet<>()).add(key);
            return false;
        };
    }

    /**
     * W-TinyLFU, simplified: a 1% window LRU in front of a main LRU (Caffeine segments the main area and adapts
     * the window). A key leaving the window enters main only if a frequency sketch says it is used more often
     * than main's eviction victim. The sketch counts every request and halves its counters now and then, so old
     * popularity fades.
     */
    static Policy wTinyLfu(int capacity) {
        int windowCap = Math.max(1, capacity / 100), mainCap = capacity - windowCap;
        LinkedHashMap<Integer, Boolean> window = new LinkedHashMap<>(16, 0.75f, true);
        LinkedHashMap<Integer, Boolean> main = new LinkedHashMap<>(16, 0.75f, true);
        int width = Integer.highestOneBit(capacity * 8) * 2, mask = width - 1;
        int[][] sketch = new int[4][width];                 // 4 rows of counters that saturate at 15
        int[] added = { 0 };
        return key -> {
            for (int row = 0; row < 4; row++) {             // count the request
                int i = index(key, row) & mask;
                if (sketch[row][i] < 15) sketch[row][i]++;
            }
            if (++added[0] == 10 * capacity) {               // ageing: halve every counter
                for (int[] r : sketch) for (int i = 0; i < width; i++) r[i] >>= 1;
                added[0] = 0;
            }
            if (window.get(key) != null || main.get(key) != null) return true;
            window.put(key, true);
            if (window.size() > windowCap) {
                int candidate = window.keySet().iterator().next();
                window.remove(candidate);
                if (main.size() < mainCap) { main.put(candidate, true); return false; }
                int victim = main.keySet().iterator().next();
                if (estimate(sketch, candidate, mask) > estimate(sketch, victim, mask)) {
                    main.remove(victim);
                    main.put(candidate, true);
                }                                            // otherwise the candidate is dropped
            }
            return false;
        };
    }

    static int index(int key, int row) {
        int h = (key + row * 0x61c88647) * 0x9e3779b1;
        return h ^ (h >>> 15);
    }

    static int estimate(int[][] sketch, int key, int mask) {
        int min = Integer.MAX_VALUE;
        for (int row = 0; row < 4; row++) min = Math.min(min, sketch[row][index(key, row) & mask]);
        return min;
    }

    public static void main(String[] args) {
        double[] cdf = new double[MENUS];
        double sum = 0;
        for (int k = 1; k <= MENUS; k++) { sum += 1.0 / k; cdf[k - 1] = sum; }   // Zipf, s = 1.0
        for (int k = 0; k < MENUS; k++) cdf[k] /= sum;
        int[] lunch = new int[MENUS], dinner = new int[MENUS];                  // rank -> menu id
        for (int i = 0; i < MENUS; i++) lunch[i] = dinner[i] = i;
        Random shuffle = new Random(7);
        for (int i = MENUS - 1; i > 0; i--) { int j = shuffle.nextInt(i + 1); int t = dinner[i]; dinner[i] = dinner[j]; dinner[j] = t; }

        System.out.printf(Locale.ROOT, "Cache of %,d entries; %,d menus, Zipf popularity (s = 1.0); one seeded stream for every policy%n", CAPACITY, MENUS);
        System.out.printf(Locale.ROOT, "Best possible for a fixed set of the %,d most popular menus: %.1f%% of requests%n", CAPACITY, 100 * cdf[CAPACITY - 1]);
        System.out.println("Phases: lunch; lunch while a report job reads 50,000 other menus once each; dinner, when other menus are popular");
        System.out.printf("%n%-26s %8s %8s %8s%n", "hit ratio of menu reads", "lunch", "scan", "dinner");
        Map<String, Policy> policies = new LinkedHashMap<>();
        policies.put("LRU", lru(CAPACITY));
        policies.put("LFU", lfu(CAPACITY));
        policies.put("W-TinyLFU (simplified)", wTinyLfu(CAPACITY));
        Map<String, double[]> results = new LinkedHashMap<>();
        for (var p : policies.entrySet()) {
            Random rnd = new Random(42);                    // the same requests for each policy
            Policy cache = p.getValue();
            phase(cache, rnd, cdf, lunch, 200_000, 0);       // warm up
            double a = phase(cache, rnd, cdf, lunch, 200_000, 0);
            double b = phase(cache, rnd, cdf, lunch, 2 * SCAN, SCAN);
            double c = phase(cache, rnd, cdf, dinner, 300_000, 0);
            results.put(p.getKey(), new double[] { a, b, c });
            System.out.printf(Locale.ROOT, "%-26s %7.1f%% %7.1f%% %7.1f%%%n", p.getKey(), 100 * a, 100 * b, 100 * c);
        }
        System.out.println("\ndatabase reads a second at 20,000 menu reads a second (the innings break): (1 − hit ratio) × 20,000");
        results.forEach((name, r) -> System.out.printf(Locale.ROOT, "%-26s %,8d %,8d %,8d%n",
                name, Math.round((1 - r[0]) * 20_000), Math.round((1 - r[1]) * 20_000), Math.round((1 - r[2]) * 20_000)));
    }

    /** Sends requests; with scanKeys > 0 every other request reads a new scan key. Returns the menus' hit ratio. */
    static double phase(Policy cache, Random rnd, double[] cdf, int[] order, int requests, int scanKeys) {
        int hits = 0, menuReads = 0, scanned = 0;
        for (int i = 0; i < requests; i++) {
            if (scanKeys > 0 && i % 2 == 1 && scanned < scanKeys) { cache.access(MENUS + scanned++); continue; }
            int rank = Math.min(MENUS - 1, Math.abs(Arrays.binarySearch(cdf, rnd.nextDouble()) + 1));
            if (cache.access(order[rank])) hits++;
            menuReads++;
        }
        return (double) hits / menuReads;
    }
}
