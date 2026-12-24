import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Random;
import java.util.Set;

// Rough heap cost per entry, measured as the change in used heap after garbage collection.
// The numbers depend on the JVM and its settings (compressed references are on by default for
// heaps under 32 GB), so treat them as estimates. Run: java -Xmx2g --source 21 MemoryPerEntry.java
public class MemoryPerEntry {
    static long used() {
        Runtime r = Runtime.getRuntime();
        for (int i = 0; i < 5; i++) {
            System.gc();
            try { Thread.sleep(100); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        return r.totalMemory() - r.freeMemory();
    }

    public static void main(String[] args) {
        int n = 1_000_000;
        Random rnd = new Random(1);
        int[] keys = new int[n];
        for (int i = 0; i < n; i++) keys[i] = rnd.nextInt();

        long before = used();
        Map<Integer, Integer> small = new HashMap<>();
        for (int k : keys) small.put(k, 1);                     // value 1: the cached Integer, no new object
        System.out.printf("HashMap<Integer, Integer>, value 1:     %.1f bytes per entry%n", (used() - before) / (double) small.size());
        small = null;

        before = used();
        Map<Integer, Integer> big = new HashMap<>();
        for (int i = 0; i < n; i++) big.put(keys[i], 1000 + i);  // values above 127: one Integer each
        System.out.printf("HashMap<Integer, Integer>, values > 127: %.1f bytes per entry%n", (used() - before) / (double) big.size());
        big = null;

        before = used();
        Set<Integer> set = new HashSet<>();
        for (int k : keys) set.add(k);
        System.out.printf("HashSet<Integer>:                       %.1f bytes per entry%n", (used() - before) / (double) set.size());
        set = null;

        before = used();
        int[] counts = new int[n];
        System.out.printf("int[] counting array:                   %.1f bytes per slot%n", (used() - before) / (double) counts.length);
    }
}
