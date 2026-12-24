// JdkFacts · the JDK behaviour that the Projects bank relies on (src/content/projects.js and the
// starters under labs/projects/), checked by running it rather than by memory.
// Run: java --source 21 JdkFacts.java   (prints "ok" or "FAILED" per fact; exit status 1 on a failure)
import java.math.BigDecimal;
import java.math.MathContext;
import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NavigableSet;
import java.util.Objects;
import java.util.PriorityQueue;
import java.util.Random;
import java.util.TreeSet;
import java.util.function.Supplier;

public class JdkFacts {

    static int failures;

    static void check(boolean ok, String fact) {
        System.out.println((ok ? "ok      " : "FAILED  ") + fact);
        if (!ok) failures++;
    }

    static boolean throwsIndexOutOfBounds(Runnable r) {
        try {
            r.run();
            return false;
        } catch (IndexOutOfBoundsException e) {
            return true;
        }
    }

    /** The algorithm that the Javadoc of java.util.Random specifies, written out. */
    static final class SpecRandom {
        private long seed;
        SpecRandom(long seed) { this.seed = (seed ^ 0x5DEECE66DL) & ((1L << 48) - 1); }
        int next(int bits) {
            seed = (seed * 0x5DEECE66DL + 0xBL) & ((1L << 48) - 1);
            return (int) (seed >>> (48 - bits));
        }
        int nextInt() { return next(32); }
        int nextInt(int bound) {
            int r = next(31), m = bound - 1;
            if ((bound & m) == 0) return (int) ((bound * (long) r) >> 31);
            for (int u = r; u - (r = u % bound) + m < 0; u = next(31)) { }
            return r;
        }
        double nextDouble() { return (((long) next(26) << 27) + next(27)) * 0x1.0p-53; }
        boolean nextBoolean() { return next(1) != 0; }
    }

    static <T> List<T> pollAll(PriorityQueue<T> q) {
        List<T> out = new ArrayList<>();
        while (!q.isEmpty()) out.add(q.poll());
        return out;
    }

    public static void main(String[] args) {
        System.out.println("Java " + System.getProperty("java.version"));

        // DynamicArray mirrors these ArrayList behaviours (labs/projects/p1, DynamicArrayTest).
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3, 4));
        Iterator<Integer> it = list.iterator();
        it.next();
        while (!list.isEmpty()) list.remove(0);
        boolean cme;
        try {
            it.next();
            cme = false;
        } catch (ConcurrentModificationException e) {
            cme = true;
        }
        List<Integer> afterRemove = new ArrayList<>(List.of(1, 2, 3, 4));
        Iterator<Integer> it2 = afterRemove.iterator();
        it2.next();
        while (!afterRemove.isEmpty()) afterRemove.remove(0);
        check(it2.hasNext() && cme, "ArrayList: after the list shrinks under an iterator, hasNext() is still true and next() throws ConcurrentModificationException");

        List<Integer> s = new ArrayList<>(List.of(1, 2));
        Iterator<Integer> it3 = s.iterator();
        s.set(1, 5);
        check(it3.next() == 1 && it3.next() == 5, "ArrayList: set() does not disturb an iterator (it is not a change of size)");

        List<Integer> three = new ArrayList<>(List.of(1, 2, 3));
        check(throwsIndexOutOfBounds(() -> three.get(-1)) && throwsIndexOutOfBounds(() -> three.get(3))
                && throwsIndexOutOfBounds(() -> three.set(3, 0)) && throwsIndexOutOfBounds(() -> three.remove(3))
                && throwsIndexOutOfBounds(() -> three.add(4, 0)) && throwsIndexOutOfBounds(() -> three.add(-1, 0))
                && three.equals(List.of(1, 2, 3)),
                "ArrayList: get, set, remove and add with a bad index throw IndexOutOfBoundsException and change nothing");
        check(throwsIndexOutOfBounds(() -> Objects.checkIndex(3, 3)) && throwsIndexOutOfBounds(() -> Objects.checkIndex(-1, 3)),
                "Objects.checkIndex throws IndexOutOfBoundsException for -1 and for the length");

        List<String> withNull = new ArrayList<>();
        withNull.add("a");
        withNull.add(null);
        check(withNull.indexOf(null) == 1 && withNull.toString().equals("[a, null]"), "ArrayList: null elements are allowed; indexOf(null) works; toString() is \"[a, null]\"");

        // The P2 generator is the same on every machine because Random's algorithm is specified.
        Random real = new Random(2027);
        SpecRandom spec = new SpecRandom(2027);
        boolean same = true;
        for (int i = 0; i < 100_000 && same; i++) {
            switch (i % 4) {
                case 0 -> same = real.nextInt() == spec.nextInt();
                case 1 -> same = real.nextInt(1 + i % 5_760) == spec.nextInt(1 + i % 5_760);
                case 2 -> same = real.nextDouble() == spec.nextDouble();
                default -> same = real.nextBoolean() == spec.nextBoolean();
            }
        }
        check(same, "java.util.Random follows the algorithm in its Javadoc for nextInt(), nextInt(bound), nextDouble() and nextBoolean() (100,000 calls)");

        Random rnd = new Random(1);
        MathContext mc = new MathContext(60);
        boolean rounded = true;
        for (int i = 0; i < 20_000 && rounded; i++) {
            long n = rnd.nextInt(100_000_000);
            double r = Math.sqrt(n);
            BigDecimal exact = new BigDecimal(n).sqrt(mc);
            BigDecimal err = new BigDecimal(r).subtract(exact).abs();
            rounded = err.compareTo(new BigDecimal(Math.nextUp(r)).subtract(exact).abs()) <= 0
                    && err.compareTo(new BigDecimal(Math.nextDown(r)).subtract(exact).abs()) <= 0;
        }
        boolean squares = true;
        for (int k = 0; k <= 10_000; k++) squares &= Math.sqrt((double) k * k) == k;
        check(rounded && squares, "Math.sqrt returns the double nearest the true root (20,000 integers below 10^8) and is exact on perfect squares");

        // References named in the starter's package notes.
        int capacity = 2;
        Map<String, Integer> lru = new LinkedHashMap<>(16, 0.75f, true) {
            @Override protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) { return size() > capacity; }
        };
        lru.put("a", 1);
        lru.put("b", 2);
        lru.get("a");
        lru.put("c", 3);
        check(new ArrayList<>(lru.keySet()).equals(List.of("a", "c")), "LinkedHashMap in access order with removeEldestEntry evicts the least recently used key");

        NavigableSet<String> names = new TreeSet<>(List.of("kesarpur", "kesarpur road", "sonapur"));
        Supplier<Boolean> prefixKes = () -> { String c = names.ceiling("kesar"); return c != null && c.startsWith("kesar"); };
        Supplier<Boolean> prefixKz = () -> { String c = names.ceiling("kz"); return c != null && c.startsWith("kz"); };
        check(prefixKes.get() && !prefixKz.get(), "TreeSet.ceiling(prefix) answers startsWith: true for \"kesar\", false for \"kz\"");

        PriorityQueue<Integer> heapified = new PriorityQueue<>(List.of(5, 4, 3, 2, 1));
        PriorityQueue<Integer> offered = new PriorityQueue<>();
        for (int x : List.of(5, 4, 3, 2, 1)) offered.offer(x);
        String a = heapified.toString(), b = offered.toString();
        check(!a.equals(b) && pollAll(heapified).equals(pollAll(offered)),
                "PriorityQueue: heapify gives " + a + " and five offers give " + b + ", but poll() returns the same order");

        check(String.format(Locale.ROOT, "%,d", 3_000).equals("3,000") && String.format(Locale.ROOT, "%.2f", 0.5).equals("0.50"),
                "String.format with Locale.ROOT groups thousands with commas and uses a decimal point");

        System.out.println(failures == 0 ? "All facts hold." : failures + " fact(s) failed.");
        if (failures > 0) System.exit(1);
    }
}
