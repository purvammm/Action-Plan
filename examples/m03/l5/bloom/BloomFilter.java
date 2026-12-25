import java.nio.charset.StandardCharsets;
import java.util.BitSet;
import java.util.Locale;

/**
 * Cache penetration: a bot asks SangamEats for menu ids that do not exist, so every request misses the
 * cache and reaches the database. A Bloom filter of every real id answers "certainly not" for most of them.
 * Sized with m = -n ln p / (ln 2)^2 bits and k = (m / n) ln 2 hash functions.
 */
public class BloomFilter {
    final BitSet bits;
    final int m, k;

    BloomFilter(int expectedItems, double falsePositiveRate) {
        m = (int) Math.ceil(-expectedItems * Math.log(falsePositiveRate) / (Math.log(2) * Math.log(2)));
        k = Math.max(1, (int) Math.round((double) m / expectedItems * Math.log(2)));
        bits = new BitSet(m);
    }

    void add(String key) {
        long h = hash64(key);
        for (int i = 0; i < k; i++) bits.set(index(h, i));
    }

    /** false means "certainly not added"; true means "probably added". */
    boolean mightContain(String key) {
        long h = hash64(key);
        for (int i = 0; i < k; i++) if (!bits.get(index(h, i))) return false;
        return true;
    }

    /** Double hashing: the i-th position is h1 + i × h2, from the two halves of one 64-bit hash. */
    int index(long h, int i) {
        int h1 = (int) h, h2 = (int) (h >>> 32);
        return Math.floorMod(h1 + i * h2, m);
    }

    /** FNV-1a over the UTF-8 bytes, then a 64-bit finaliser so that similar keys spread out. */
    static long hash64(String key) {
        long h = 0xcbf29ce484222325L;
        for (byte b : key.getBytes(StandardCharsets.UTF_8)) { h ^= b & 0xff; h *= 0x100000001b3L; }
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL; h ^= h >>> 33; h *= 0xc4ceb9fe1a85ec53L; h ^= h >>> 33;
        return h;
    }

    public static void main(String[] args) {
        int menus = 1_000_000, probes = 1_000_000;
        BloomFilter filter = new BloomFilter(menus, 0.01);
        for (int id = 1; id <= menus; id++) filter.add("menu:" + id);
        System.out.printf(Locale.ROOT, "Bloom filter for %,d menu ids at a 1%% target false-positive rate%n", menus);
        System.out.printf(Locale.ROOT, "  %,d bits (%.2f MB, %.1f bits an id), %d hash functions%n",
                filter.m, filter.m / 8e6, (double) filter.m / menus, filter.k);

        int missing = 0;
        for (int id = 1; id <= menus; id++) if (!filter.mightContain("menu:" + id)) missing++;
        System.out.printf(Locale.ROOT, "  real ids reported absent (false negatives): %,d of %,d%n", missing, menus);

        int falsePositives = 0;
        for (int id = 0; id < probes; id++) if (filter.mightContain("menu:9" + String.format("%09d", id))) falsePositives++;
        System.out.printf(Locale.ROOT, "  made-up ids reported present (false positives): %,d of %,d (%.2f%%)%n",
                falsePositives, probes, 100.0 * falsePositives / probes);

        System.out.printf(Locale.ROOT, "%nA bot sends %,d requests a second for made-up ids%n", 20_000);
        System.out.printf(Locale.ROOT, "  database reads a second without the filter: %,d%n", 20_000);
        System.out.printf(Locale.ROOT, "  database reads a second with the filter:    about %,d (the false positives)%n",
                Math.round(20_000.0 * falsePositives / probes));
        System.out.printf(Locale.ROOT, "  a negative cache instead holds one entry per made-up id: %,d new entries a minute%n", 20_000 * 60);
    }
}
