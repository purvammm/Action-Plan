// SortInternals.java · what Java's sorts do in JDK 21: stability of the object sort (and why it
// matters for multi-key orders), TimSort's comparisons on sorted, reversed and random input, a
// broken comparator, and sorting a LinkedList.
// Questions: int-sorts-compared, int-stable-sort, int-timsort, java-comparator-subtraction.
// Run: java --source 21 SortInternals.java
import java.util.*;

public class SortInternals {
    record Booking(String pnr, String cls, int fare) {}
    static long compares;

    public static void main(String[] args) {
        // Stability: sort by fare, then stably by class; equal classes keep the fare order.
        List<Booking> b = new ArrayList<>(List.of(
            new Booking("P1", "SL", 640), new Booking("P2", "3A", 1710), new Booking("P3", "SL", 455),
            new Booking("P4", "2A", 2405), new Booking("P5", "3A", 1325), new Booking("P6", "SL", 520)));
        b.sort(Comparator.comparingInt(Booking::fare));
        b.sort(Comparator.comparing(Booking::cls));
        System.out.print("by fare, then stably by class:");
        for (Booking x : b) System.out.print(" " + x.cls() + "/" + x.fare());
        System.out.println();

        // An unstable sort (plain heapsort of indices) can break the earlier order.
        Booking[] arr = { new Booking("P1", "SL", 455), new Booking("P2", "SL", 520), new Booking("P3", "SL", 640), new Booking("P4", "3A", 1325) };
        Integer[] idx = {0, 1, 2, 3};
        heapSortByClass(arr, idx);
        System.out.print("the same idea with a heapsort by class:");
        for (int i : idx) System.out.print(" " + arr[i].cls() + "/" + arr[i].fare());
        System.out.println();

        // TimSort: n - 1 comparisons on sorted and on strictly reversed input.
        int n = 100_000;
        Integer[] sorted = new Integer[n], reversed = new Integer[n], random = new Integer[n];
        Random rnd = new Random(5);
        for (int i = 0; i < n; i++) { sorted[i] = i; reversed[i] = n - i; random[i] = rnd.nextInt(); }
        Comparator<Integer> counting = (x, y) -> { compares++; return Integer.compare(x, y); };
        for (Integer[] a : List.of(sorted, reversed, random)) {
            compares = 0;
            Arrays.sort(a.clone(), counting);
            System.out.print(compares + " ");
        }
        System.out.printf("comparisons for n = %d sorted, reversed, random (n log2 n = %.0f)%n", n, n * Math.log(n) / Math.log(2));

        // Sorted runs: 10 sorted blocks of 10 000 merge in far fewer comparisons than random data.
        Integer[] blocks = new Integer[n];                                         // block b holds b, 10 + b, 20 + b, ...
        for (int blk = 0, k = 0; blk < 10; blk++) for (int j = 0; j < n / 10; j++) blocks[k++] = j * 10 + blk;
        compares = 0;
        Arrays.sort(blocks.clone(), counting);
        System.out.println(compares + " comparisons for ten sorted runs of 10 000 values each");

        // A comparator that subtracts overflows and breaks the contract.
        int threw = 0, wrong = 0, right = 0;
        String message = "";
        for (int seed = 1; seed <= 20; seed++) {
            Integer[] wide = new Integer[2000];
            Random r = new Random(seed);
            for (int i = 0; i < wide.length; i++) wide[i] = r.nextInt();
            try {
                Arrays.sort(wide, (x, y) -> x - y);
                if (isSorted(wide)) right++; else wrong++;
            } catch (IllegalArgumentException e) { threw++; message = e.getMessage(); }
        }
        System.out.println("subtracting comparator, 20 arrays of 2000 random ints: " + threw + " threw (\"" + message + "\"), " + wrong + " came back unsorted, " + right + " sorted");
        Integer[] three = { -2_000_000_000, 2_000_000_000, 0 };
        Arrays.sort(three, (x, y) -> x - y);
        int big = 2_000_000_000, small = -2_000_000_000;
        System.out.println("subtracting comparator on [-2000000000, 2000000000, 0]: " + Arrays.toString(three) + "; 2000000000 - (-2000000000) = " + (big - small));

        // Two keys in opposite directions, written two ways; reversed() flips everything before it.
        List<Booking> c = new ArrayList<>(List.of(new Booking("P3", "SL", 455), new Booking("P1", "SL", 640), new Booking("P2", "3A", 640), new Booking("P4", "2A", 455)));
        c.sort(Comparator.comparing(Booking::fare, Comparator.reverseOrder()).thenComparing(Booking::pnr));
        List<Booking> d = new ArrayList<>(c);
        d.sort(Comparator.comparingInt(Booking::fare).reversed().thenComparing(Booking::pnr));
        List<Booking> e = new ArrayList<>(c);
        e.sort(Comparator.comparingInt(Booking::fare).thenComparing(Booking::pnr).reversed());
        System.out.println("fare descending, then PNR ascending: " + pnrs(c) + " = " + pnrs(d) + "; with .reversed() at the end, PNR descends too: " + pnrs(e));

        // Sorting (value, index) pairs without boxing: pack into longs, values may be negative.
        int[] vals = {5, -3, 5, 0, -3, Integer.MIN_VALUE, Integer.MAX_VALUE};
        long[] packed = new long[vals.length];
        for (int i = 0; i < vals.length; i++) packed[i] = (long) vals[i] << 32 | i;
        Arrays.sort(packed);
        StringBuilder po = new StringBuilder();
        for (long x : packed) po.append((int) (x >> 32)).append('@').append((int) x).append(' ');
        Integer[] byIdx = {0, 1, 2, 3, 4, 5, 6};
        Arrays.sort(byIdx, Comparator.comparingInt((Integer i) -> vals[i]));
        StringBuilder bo = new StringBuilder();
        for (int i : byIdx) bo.append(vals[i]).append('@').append(i).append(' ');
        System.out.println("packed longs sorted: " + po.toString().trim() + "; same as a stable index sort: " + po.toString().equals(bo.toString()));

        // Collections.sort on a LinkedList copies to an array, sorts and writes back.
        LinkedList<Integer> ll = new LinkedList<>();
        for (int i = 0; i < 10; i++) ll.add((i * 7) % 10);
        Collections.sort(ll);
        System.out.println("Collections.sort(linkedList): " + ll);
    }

    static String pnrs(List<Booking> l) { StringBuilder sb = new StringBuilder(); for (Booking b : l) sb.append(b.pnr()).append(' '); return sb.toString().trim(); }
    static boolean isSorted(Integer[] a) { for (int i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false; return true; }

    // Heapsort of an index array by class name (a max-heap, so the result is ascending).
    static void heapSortByClass(Booking[] a, Integer[] idx) {
        Comparator<Integer> c = Comparator.comparing(i -> a[i].cls());
        int n = idx.length;
        for (int i = n / 2 - 1; i >= 0; i--) sift(idx, i, n, c);
        for (int end = n - 1; end > 0; end--) { Integer t = idx[0]; idx[0] = idx[end]; idx[end] = t; sift(idx, 0, end, c); }
    }
    static void sift(Integer[] h, int i, int n, Comparator<Integer> c) {
        while (2 * i + 1 < n) {
            int k = 2 * i + 1;
            if (k + 1 < n && c.compare(h[k + 1], h[k]) > 0) k++;
            if (c.compare(h[i], h[k]) >= 0) return;
            Integer t = h[i]; h[i] = h[k]; h[k] = t;
            i = k;
        }
    }
}
