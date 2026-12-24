import java.util.*;

// Lesson 7.2 · Sorting in Java: comparators built from keys, index sorts and custom orders.
class JavaSortTemplates {
    record Booking(String pnr, int fare, int minute) {}

    // Several keys: compare the first key; only on a tie look at the next. Never subtract.
    // Invariant of the result: no adjacent pair is out of order under (fare desc, minute asc, pnr asc).
    static void sortBookings(List<Booking> bookings) {
        bookings.sort(Comparator.comparingInt(Booking::fare).reversed()   // reversed() right after its key
                                .thenComparingInt(Booking::minute)
                                .thenComparing(Booking::pnr));             // a total order: no two differ only in hidden fields
    }

    // Indices sorted by value; the values stay where they are. Stable: equal values keep index order.
    static Integer[] orderByValue(int[] values) {
        Integer[] order = new Integer[values.length];
        for (int i = 0; i < values.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> values[i]));
        return order;
    }

    // The same without boxing: the value in the high 32 bits, the index in the low 32 bits.
    static int[] orderByValuePacked(int[] values) {
        long[] packed = new long[values.length];
        for (int i = 0; i < values.length; i++) packed[i] = ((long) values[i] << 32) | i;
        Arrays.sort(packed);                       // primitives: dual-pivot quicksort, no comparator
        int[] order = new int[values.length];
        for (int r = 0; r < values.length; r++) order[r] = (int) packed[r];
        return order;
    }

    // A custom order given by a rank table (what varies: the table, for example a custom alphabet).
    static void sortByRank(String[] items, Map<String, Integer> rank) {
        Arrays.sort(items, Comparator.comparingInt((String s) -> rank.getOrDefault(s, Integer.MAX_VALUE))
                                     .thenComparing(Comparator.naturalOrder()));
    }

    // A custom order from a pairwise rule: a goes first when "a then b" is better than "b then a".
    // Prove the rule is transitive (it orders by one number per item), then sort with it.
    static <T> void sortByPairRule(T[] items, Comparator<T> aThenBIsBetter) {
        Arrays.sort(items, aThenBIsBetter);
    }

    // int[] in descending order: Arrays.sort(int[]) has no comparator, so sort ascending and reverse.
    static void sortDescending(int[] a) {
        Arrays.sort(a);
        for (int i = 0, j = a.length - 1; i < j; i++, j--) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
        }
    }
}
