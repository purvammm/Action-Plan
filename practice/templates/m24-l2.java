import java.util.*;

// Lesson 24.2 · The Fenwick tree (binary indexed tree): point add and prefix sum, both O(log n).
// Invariant: tree is 1-based, and tree[i] holds the sum of the lowbit(i) = i & -i values that end
// at position i, that is positions i - lowbit(i) + 1 .. i. Index 0 is never used: 0 & -0 == 0,
// so a loop that reaches 0 while adding lowbit never moves.
class FenwickTemplates {

    // What varies: the API base. These take 1-based positions, as judge-style input does; for a
    // 0-based array call add(tree, i + 1, delta) and prefix(tree, i + 1). Keep the conversion in one place.
    static void add(long[] tree, int i, long delta) {          // position i gains delta
        for (; i < tree.length; i += i & -i) tree[i] += delta;  // every node whose block contains i
    }

    static long prefix(long[] tree, int i) {                   // positions 1..i; prefix(tree, 0) == 0
        long sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];              // blocks that tile (0, i] exactly
        return sum;
    }

    static long rangeSum(long[] tree, int l, int r) {          // positions l..r, 1 <= l <= r
        return prefix(tree, r) - prefix(tree, l - 1);
    }

    // O(n) build: put each value in its own slot, then push every slot into its parent once.
    static long[] build(int[] values) {                        // values[0] is position 1
        long[] tree = new long[values.length + 1];
        for (int i = 1; i <= values.length; i++) tree[i] += values[i - 1];
        for (int i = 1; i <= values.length; i++) {
            int parent = i + (i & -i);
            if (parent < tree.length) tree[parent] += tree[i];
        }
        return tree;
    }

    // A "set position i to u" problem: the tree only adds, so keep the current values beside it.
    static void set(long[] tree, long[] value, int i, long u) {
        add(tree, i, u - value[i]);
        value[i] = u;
    }

    // Coordinate compression: ranks 1..m that keep the order; equal values share a rank.
    // O(n log n). Values up to 10^9 (or negative) then fit a tree of m + 1 <= n + 1 slots.
    static int[] ranks(int[] values) {
        int[] sorted = values.clone();
        Arrays.sort(sorted);
        int m = 0;
        for (int i = 0; i < sorted.length; i++) if (i == 0 || sorted[i] != sorted[i - 1]) sorted[m++] = sorted[i];
        int[] rank = new int[values.length];
        for (int i = 0; i < values.length; i++) rank[i] = Arrays.binarySearch(sorted, 0, m, values[i]) + 1;
        return rank;
    }

    // Counting with a tree over values: pairs i < j with a[i] > a[j] (inversions).
    // Invariant: before index j, the tree counts the ranks of a[0..j-1].
    static long inversions(int[] a) {
        int[] rank = ranks(a);
        long[] tree = new long[a.length + 1];
        long count = 0;                                          // up to n(n-1)/2, about 5 * 10^9 for 10^5
        for (int j = 0; j < a.length; j++) {
            count += j - prefix(tree, rank[j]);                  // earlier values strictly greater
            add(tree, rank[j], 1);                               // query first, then insert
        }
        return count;
    }

    // The smallest position p with prefix(p) >= k, for non-negative values (the k-th item).
    // Walks down the powers of two instead of binary searching on prefix: O(log n).
    static int lowerBound(long[] tree, long k) {
        int pos = 0;
        for (int step = Integer.highestOneBit(Math.max(1, tree.length - 1)); step > 0; step >>= 1) {
            if (pos + step < tree.length && tree[pos + step] < k) {
                pos += step;
                k -= tree[pos];
            }
        }
        return pos + 1;                                          // tree.length if the total is below k
    }

    // Prefix maximum when values only ever grow (a DP over values, as in Flowers or LIS):
    // the same jumps with max instead of +. It cannot answer an arbitrary range [l, r].
    static void raise(long[] best, int i, long v) {
        for (; i < best.length; i += i & -i) best[i] = Math.max(best[i], v);
    }

    static long prefixMax(long[] best, int i) {
        long m = Long.MIN_VALUE;
        for (; i > 0; i -= i & -i) m = Math.max(m, best[i]);
        return m;
    }
}
