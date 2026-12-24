import java.util.*;

// Lesson 24.4 · Lazy propagation and offline tricks.
// Invariant: tree[k] is the true sum of node k's range [lo, hi], counting every add that has
// reached node k, and lazy[k] is an add node k has taken but not yet passed to its children.
// Every operation pushes a node's tag down before it goes below that node, so whatever it reads
// below is correct. Range add and range sum, both O(log n).
class LazyTemplates {

    static void apply(long[] tree, long[] lazy, int k, int lo, int hi, long v) {
        tree[k] += v * (hi - lo + 1);                            // what varies: for a max tree, tree[k] += v
        lazy[k] += v;                                            // tags compose by adding
    }

    static void push(long[] tree, long[] lazy, int k, int lo, int hi) {
        if (lazy[k] == 0) return;
        int mid = lo + (hi - lo) / 2;
        apply(tree, lazy, 2 * k, lo, mid, lazy[k]);
        apply(tree, lazy, 2 * k + 1, mid + 1, hi, lazy[k]);
        lazy[k] = 0;
    }

    static void build(long[] tree, int[] nums, int k, int lo, int hi) {
        if (lo == hi) { tree[k] = nums[lo]; return; }
        int mid = lo + (hi - lo) / 2;
        build(tree, nums, 2 * k, lo, mid);
        build(tree, nums, 2 * k + 1, mid + 1, hi);
        tree[k] = tree[2 * k] + tree[2 * k + 1];
    }

    static void add(long[] tree, long[] lazy, int k, int lo, int hi, int l, int r, long v) {
        if (r < lo || hi < l) return;                            // outside: untouched
        if (l <= lo && hi <= r) { apply(tree, lazy, k, lo, hi, v); return; }   // inside: tag, stop
        push(tree, lazy, k, lo, hi);                             // partial: tag down first
        int mid = lo + (hi - lo) / 2;
        add(tree, lazy, 2 * k, lo, mid, l, r, v);
        add(tree, lazy, 2 * k + 1, mid + 1, hi, l, r, v);
        tree[k] = tree[2 * k] + tree[2 * k + 1];                 // children are correct again
    }

    static long sum(long[] tree, long[] lazy, int k, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return tree[k];                  // already counts every add above
        push(tree, lazy, k, lo, hi);
        int mid = lo + (hi - lo) / 2;
        return sum(tree, lazy, 2 * k, lo, mid, l, r) + sum(tree, lazy, 2 * k + 1, mid + 1, hi, l, r);
    }

    // ---------------------------------------------------------------- range add, range sum with two Fenwicks
    // Adding v to positions l..r (1-based) changes prefix(p) by v * (p - l + 1) for l <= p <= r and by
    // v * (r - l + 1) after r. Keep b1 = the difference array d and b2 = the array (i - 1) * d[i];
    // then prefix(p) = p * sum(b1, p) - sum(b2, p).
    static void fenAdd(long[] t, int i, long v) { for (; i < t.length; i += i & -i) t[i] += v; }
    static long fenSum(long[] t, int i) { long s = 0; for (; i > 0; i -= i & -i) s += t[i]; return s; }

    static void rangeAdd(long[] b1, long[] b2, int l, int r, long v) {      // b1, b2 have n + 2 slots
        fenAdd(b1, l, v);
        fenAdd(b1, r + 1, -v);
        fenAdd(b2, l, v * (l - 1));
        fenAdd(b2, r + 1, -v * r);
    }

    static long prefixSum(long[] b1, long[] b2, int p) {
        return fenSum(b1, p) * p - fenSum(b2, p);
    }

    // ---------------------------------------------------------------- coordinate compression
    // Sorted distinct coordinates; index = position in the list. For half-open intervals [s, e),
    // compress both ends, and let cell j stand for the elementary piece [xs[j], xs[j + 1]):
    // the interval covers cells index(s) .. index(e) - 1. Closed intervals [s, e] cover index(s) .. index(e).
    static long[] coordinates(long[]... groups) {
        int total = 0;
        for (long[] g : groups) total += g.length;
        long[] xs = new long[total];
        int t = 0;
        for (long[] g : groups) for (long x : g) xs[t++] = x;
        Arrays.sort(xs);
        int m = 0;
        for (int i = 0; i < xs.length; i++) if (i == 0 || xs[i] != xs[i - 1]) xs[m++] = xs[i];
        return Arrays.copyOf(xs, m);
    }

    static int index(long[] xs, long x) {                       // x must be one of the coordinates
        return Arrays.binarySearch(xs, x);
    }

    // ---------------------------------------------------------------- offline order
    // When every query is known in advance, answer them in the order that makes the structure
    // simplest: sort by a threshold and insert items as the threshold passes them, or sort by the
    // right end and sweep. Keep each query's original index so the answers come out in input order.
    static int[] orderBy(int[] keys) {
        Integer[] idx = new Integer[keys.length];
        for (int i = 0; i < keys.length; i++) idx[i] = i;
        Arrays.sort(idx, Comparator.comparingInt(i -> keys[i]));
        int[] out = new int[keys.length];
        for (int i = 0; i < keys.length; i++) out[i] = idx[i];
        return out;
    }
}
