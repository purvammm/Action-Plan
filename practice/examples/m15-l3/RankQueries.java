import java.util.*;

// Lesson 15.3 · "How many bookings were made before time t?" TreeSet answers it by counting a view;
// a Fenwick tree over the compressed times (lesson 24.2) answers it in O(log n).
// Run: java --source 21 RankQueries.java
public class RankQueries {
    // Fenwick tree over positions 1..n: add(i, d) and prefix(i) = sum of positions 1..i, both O(log n).
    static final class Fenwick {
        final int[] tree;
        Fenwick(int n) { tree = new int[n + 1]; }
        void add(int i, int d) { for (; i < tree.length; i += i & -i) tree[i] += d; }
        int prefix(int i) { int s = 0; for (; i > 0; i -= i & -i) s += tree[i]; return s; }
    }

    static String hm(int minute) { return String.format("%02d:%02d", minute / 60, minute % 60); }

    public static void main(String[] args) {
        int[] bookings = {845, 330, 1015, 600, 410, 910, 525, 1130, 700, 615};   // minutes, in arrival order
        int[] queries = {600, 331, 1200, 330};

        // Compression: every time that can occur, sorted; a time's position is its index + 1.
        int[] all = bookings.clone();
        Arrays.sort(all);

        TreeSet<Integer> set = new TreeSet<>();
        Fenwick fw = new Fenwick(all.length);
        for (int i = 0; i < bookings.length; i++) {
            set.add(bookings[i]);
            fw.add(Arrays.binarySearch(all, bookings[i]) + 1, 1);
            if (i == 4 || i == bookings.length - 1) {
                System.out.println("after " + (i + 1) + " bookings:");
                for (int t : queries) {
                    int below = lowerBound(all, t);                    // positions 1..below hold times < t
                    System.out.println("  before " + hm(t) + ": headSet(t).size() = " + set.headSet(t).size()
                            + ", Fenwick prefix(" + below + ") = " + fw.prefix(below));
                }
            }
        }
    }

    static int lowerBound(int[] a, int x) {                           // first index with a[i] >= x
        int lo = 0, hi = a.length;
        while (lo < hi) { int mid = lo + (hi - lo) / 2; if (a[mid] >= x) hi = mid; else lo = mid + 1; }
        return lo;
    }
}
