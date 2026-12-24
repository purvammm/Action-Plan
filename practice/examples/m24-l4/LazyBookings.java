import java.util.*;

public class LazyBookings {
    // Invariant: tree[k] is the true sum of node k's range, counting every add that has reached
    // node k; lazy[k] is an add that node k has taken but not yet passed to its children.
    static long[] tree, lazy;
    static int n;

    static void apply(int k, int lo, int hi, long v) {          // add v to every position of [lo, hi]
        tree[k] += v * (hi - lo + 1);
        lazy[k] += v;
    }

    static void push(int k, int lo, int hi) {                   // hand the tag to both children
        if (lazy[k] != 0) {
            int mid = lo + (hi - lo) / 2;
            apply(2 * k, lo, mid, lazy[k]);
            apply(2 * k + 1, mid + 1, hi, lazy[k]);
            lazy[k] = 0;
        }
    }

    static void add(int k, int lo, int hi, int l, int r, long v) {
        if (r < lo || hi < l) return;
        if (l <= lo && hi <= r) { apply(k, lo, hi, v); return; }     // whole node: tag it and stop
        push(k, lo, hi);                                              // before going below k
        int mid = lo + (hi - lo) / 2;
        add(2 * k, lo, mid, l, r, v);
        add(2 * k + 1, mid + 1, hi, l, r, v);
        tree[k] = tree[2 * k] + tree[2 * k + 1];
    }

    static long sum(int k, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return tree[k];
        push(k, lo, hi);
        int mid = lo + (hi - lo) / 2;
        return sum(2 * k, lo, mid, l, r) + sum(2 * k + 1, mid + 1, hi, l, r);
    }

    static String tags() {
        StringBuilder sb = new StringBuilder();
        for (int k = 1; k < lazy.length; k++) if (lazy[k] != 0) sb.append(sb.length() > 0 ? ", " : "").append("node ").append(k).append(": +").append(lazy[k]);
        return sb.length() > 0 ? sb.toString() : "none";
    }

    public static void main(String[] args) {
        // 8 segments of a route; group bookings put passengers on segments l..r. A query asks for the
        // passenger-segments on l..r (each passenger counted once per segment), the basis of the fare split.
        n = 8;
        tree = new long[4 * n];
        lazy = new long[4 * n];
        long[] plain = new long[n];                                  // the same, the slow way
        int[][] bookings = {{0, 7, 2}, {2, 5, 30}, {4, 4, 6}, {1, 3, 15}};
        for (int[] b : bookings) {
            add(1, 0, n - 1, b[0], b[1], b[2]);
            for (int i = b[0]; i <= b[1]; i++) plain[i] += b[2];
            System.out.println("add " + b[2] + " to " + b[0] + ".." + b[1] + ": root " + tree[1] + ", pending tags: " + tags());
        }
        System.out.println("sum 3..6 = " + sum(1, 0, n - 1, 3, 6) + ", pending tags: " + tags());
        System.out.println("plain array = " + Arrays.toString(plain));

        Random rnd = new Random(244);
        boolean ok = true;
        for (int op = 0; op < 20000; op++) {
            int l = rnd.nextInt(n), r = l + rnd.nextInt(n - l);
            if (rnd.nextBoolean()) {
                int v = rnd.nextInt(2001) - 1000;
                add(1, 0, n - 1, l, r, v);
                for (int i = l; i <= r; i++) plain[i] += v;
            } else {
                long want = 0;
                for (int i = l; i <= r; i++) want += plain[i];
                ok &= sum(1, 0, n - 1, l, r) == want;
            }
        }
        System.out.println("20000 random adds and sums agree with the plain array: " + ok);
    }
}
