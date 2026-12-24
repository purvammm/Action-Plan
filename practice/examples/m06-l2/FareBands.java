import java.util.Arrays;

// Rail Saathi's fare audit sorts fares into three bands around a pivot fare: below it, equal to
// it, and above it. The three-way partition does this in one pass and in place.
public class FareBands {

    // Invariant: a[0..low) < pivot, a[low..mid) == pivot, a[mid..high] not examined yet,
    // a(high..n - 1] > pivot.
    static void threeWay(int[] a, int pivot) {
        int low = 0, mid = 0, high = a.length - 1;
        while (mid <= high) {
            int v = a[mid];
            if (v < pivot) {
                swap(a, low++, mid++);
                show(v + " < " + pivot, "swap with low", low, mid, high, a);
            } else if (v == pivot) {
                mid++;
                show(v + " = " + pivot, "mid++ only", low, mid, high, a);
            } else {
                swap(a, mid, high--);
                show(v + " > " + pivot, "swap with high", low, mid, high, a);
            }
        }
    }

    // Same direction, fast and slow: read runs ahead, write marks the end of the kept part.
    // Invariant: a[0..write) holds, in their original order, the kept values among a[0..read).
    static int keepBelow(int[] a, int limit) {
        int write = 0;
        for (int read = 0; read < a.length; read++) {
            if (a[read] < limit) a[write++] = a[read];
        }
        return write;
    }

    static void show(String test, String action, int low, int mid, int high, int[] a) {
        System.out.printf("  %-9s %-14s low=%d mid=%d high=%d  %s%n", test, action, low, mid, high, Arrays.toString(a));
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    public static void main(String[] args) {
        int[] fares = {450, 300, 120, 300, 680, 90, 300, 210};
        System.out.println("three-way partition around 300 of " + Arrays.toString(fares));
        threeWay(fares, 300);
        System.out.println("result: " + Arrays.toString(fares));

        int[] again = {450, 300, 120, 300, 680, 90, 300, 210};
        int kept = keepBelow(again, 300);
        System.out.println("fares below 300 in booking order: " + Arrays.toString(Arrays.copyOf(again, kept)));
    }
}
