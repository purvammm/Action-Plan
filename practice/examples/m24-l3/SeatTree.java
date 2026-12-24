import java.util.*;

public class SeatTree {
    // Recursive segment tree. Node k covers [lo, hi]; its children are 2k and 2k + 1, split at
    // mid = lo + (hi - lo) / 2. Invariant: tree[k] = the most free seats in any coach of [lo, hi].
    static int[] tree;
    static int n;

    static void build(int[] free, int k, int lo, int hi) {
        if (lo == hi) { tree[k] = free[lo]; return; }
        int mid = lo + (hi - lo) / 2;
        build(free, 2 * k, lo, mid);
        build(free, 2 * k + 1, mid + 1, hi);
        tree[k] = Math.max(tree[2 * k], tree[2 * k + 1]);        // merge: what each node stores
    }

    static void set(int k, int lo, int hi, int i, int value, List<Integer> path) {
        path.add(k);
        if (lo == hi) { tree[k] = value; return; }
        int mid = lo + (hi - lo) / 2;
        if (i <= mid) set(2 * k, lo, mid, i, value, path);
        else set(2 * k + 1, mid + 1, hi, i, value, path);
        tree[k] = Math.max(tree[2 * k], tree[2 * k + 1]);        // recompute on the way back up
    }

    static int maxFree(int k, int lo, int hi, int l, int r, List<String> used) {
        if (r < lo || hi < l) return Integer.MIN_VALUE;          // outside: the identity of max
        if (l <= lo && hi <= r) { used.add("[" + lo + ", " + hi + "] = " + tree[k]); return tree[k]; }
        int mid = lo + (hi - lo) / 2;
        return Math.max(maxFree(2 * k, lo, mid, l, r, used), maxFree(2 * k + 1, mid + 1, hi, l, r, used));
    }

    // The leftmost coach with at least need free seats, or -1. Descend into the left child
    // whenever it has enough: one root-to-leaf path, O(log n).
    static int firstWith(int need) {
        if (tree[1] < need) return -1;
        int k = 1, lo = 0, hi = n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (tree[2 * k] >= need) { k = 2 * k; hi = mid; }
            else { k = 2 * k + 1; lo = mid + 1; }
        }
        return lo;
    }

    public static void main(String[] args) {
        int[] free = {12, 0, 7, 30, 4, 18, 9, 25};             // free seats in coaches 0..7
        n = free.length;
        tree = new int[4 * n];
        build(free, 1, 0, n - 1);
        System.out.println("free seats = " + Arrays.toString(free));
        System.out.println("tree[1..15] = " + Arrays.toString(Arrays.copyOfRange(tree, 1, 16)));

        List<String> used = new ArrayList<>();
        System.out.println("maxFree(1, 6) = " + maxFree(1, 0, n - 1, 1, 6, used) + " from " + used);

        List<Integer> path = new ArrayList<>();
        free[3] -= 12;                                           // a group books 12 seats in coach 3
        set(1, 0, n - 1, 3, free[3], path);
        System.out.println("book 12 in coach 3: path " + path + ", root now " + tree[1]);
        System.out.println("first coach with at least 15 free: " + firstWith(15));
        System.out.println("first coach with at least 26 free: " + firstWith(26));

        // Iterative bottom-up tree over the same values: leaves at it[n + i], node v = max of 2v, 2v + 1.
        int[] it = new int[2 * n];
        for (int i = 0; i < n; i++) it[n + i] = free[i];
        for (int v = n - 1; v >= 1; v--) it[v] = Math.max(it[2 * v], it[2 * v + 1]);
        boolean same = true;
        int ranges = 0;
        for (int l = 0; l < n; l++) for (int r = l; r < n; r++) {
            int best = Integer.MIN_VALUE;
            for (int lo = l + n, hi = r + n + 1; lo < hi; lo /= 2, hi /= 2) {   // the half-open run [lo, hi)
                if ((lo & 1) == 1) best = Math.max(best, it[lo++]);
                if ((hi & 1) == 1) best = Math.max(best, it[--hi]);
            }
            same &= best == maxFree(1, 0, n - 1, l, r, new ArrayList<>());
            ranges++;
        }
        System.out.println("iterative tree agrees on all " + ranges + " ranges: " + same);
    }
}
