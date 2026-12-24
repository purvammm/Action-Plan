import java.util.*;

// Lesson 24.3 · The segment tree: point updates and range queries for any associative merge.
// Invariant (recursive version): node k covers [lo, hi]; its children 2k and 2k + 1 cover
// [lo, mid] and [mid + 1, hi] with mid = lo + (hi - lo) / 2, and tree[k] == merge(tree[2k],
// tree[2k + 1]) after every operation. Node 1 is the root and covers [0, n - 1]; 4n slots suffice.
class SegmentTreeTemplates {

    // What varies: the merge and its identity (the value an outside node returns).
    // Sum: a + b and 0. Minimum: Math.min and Long.MAX_VALUE. Maximum: Math.max and Long.MIN_VALUE.
    // gcd, a count of zeros, or a small record (see BestStretch) work the same way.
    static long merge(long a, long b) { return a + b; }
    static final long IDENTITY = 0;

    static long[] create(int[] nums) {
        long[] tree = new long[4 * Math.max(1, nums.length)];
        build(tree, nums, 1, 0, nums.length - 1);
        return tree;
    }

    static void build(long[] tree, int[] nums, int k, int lo, int hi) {   // O(n): each node once
        if (lo == hi) { tree[k] = nums[lo]; return; }
        int mid = lo + (hi - lo) / 2;
        build(tree, nums, 2 * k, lo, mid);
        build(tree, nums, 2 * k + 1, mid + 1, hi);
        tree[k] = merge(tree[2 * k], tree[2 * k + 1]);          // children first, then the parent
    }

    // Set position i to value: one root-to-leaf path, then recompute every node on it. O(log n).
    static void update(long[] tree, int k, int lo, int hi, int i, long value) {
        if (lo == hi) { tree[k] = value; return; }
        int mid = lo + (hi - lo) / 2;
        if (i <= mid) update(tree, 2 * k, lo, mid, i, value);
        else update(tree, 2 * k + 1, mid + 1, hi, i, value);
        tree[k] = merge(tree[2 * k], tree[2 * k + 1]);          // the path's nodes are all that changed
    }

    // merge of nums[l..r]. Three cases: outside, inside, partial overlap (split). At most two
    // nodes per level overlap partly, so O(log n) nodes are visited.
    static long query(long[] tree, int k, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return IDENTITY;                  // no overlap
        if (l <= lo && hi <= r) return tree[k];                 // the whole node is inside [l, r]
        int mid = lo + (hi - lo) / 2;
        return merge(query(tree, 2 * k, lo, mid, l, r), query(tree, 2 * k + 1, mid + 1, hi, l, r));
    }

    // Descent on a tree of non-negative values: the smallest index p with nums[0] + ... + nums[p]
    // >= target, or -1. Go left when the left child alone reaches the target. O(log n).
    static int firstPrefixAtLeast(long[] tree, int n, long target) {
        if (tree[1] < target) return -1;
        int k = 1, lo = 0, hi = n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (tree[2 * k] >= target) { k = 2 * k; hi = mid; }
            else { target -= tree[2 * k]; k = 2 * k + 1; lo = mid + 1; }
        }
        return lo;
    }

    // ---------------------------------------------------------------- iterative, bottom-up
    // Invariant: leaves at tree[n + i]; node v (1 <= v < n) == merge(tree[2v], tree[2v + 1]).
    // 2n slots for any n. For a merge that is not commutative, keep a left and a right result.
    static long[] createIterative(int[] nums) {
        int n = nums.length;
        long[] tree = new long[2 * n];
        for (int i = 0; i < n; i++) tree[n + i] = nums[i];
        for (int v = n - 1; v >= 1; v--) tree[v] = merge(tree[2 * v], tree[2 * v + 1]);
        return tree;
    }

    static void updateIterative(long[] tree, int n, int i, long value) {
        int v = n + i;
        tree[v] = value;
        for (v /= 2; v >= 1; v /= 2) tree[v] = merge(tree[2 * v], tree[2 * v + 1]);
    }

    // The answer is res + merge of the nodes l .. r - 1 of the current level (a half-open run).
    static long queryIterative(long[] tree, int n, int left, int right) {
        long res = IDENTITY;
        for (int l = left + n, r = right + n + 1; l < r; l /= 2, r /= 2) {
            if ((l & 1) == 1) res = merge(res, tree[l++]);       // l is a right child: take it alone
            if ((r & 1) == 1) res = merge(res, tree[--r]);       // r - 1 is a left child: the same
        }
        return res;
    }
}
