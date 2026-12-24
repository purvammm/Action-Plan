import java.util.*;

// Lesson 24.1 · Choosing a structure: static data. Build once, then answer every query fast.
// Use these only when the array never changes between queries; with updates, use a Fenwick tree
// (24.2), a segment tree (24.3) or a lazy segment tree (24.4).
class StaticRangeTemplates {

    // Sums, counts, xor: operations that can be undone. Invariant: prefix[i] = nums[0] + ... +
    // nums[i - 1], so prefix[0] = 0 and prefix has n + 1 slots. O(n) build, O(1) per query.
    static long[] buildPrefix(int[] nums) {
        long[] prefix = new long[nums.length + 1];
        for (int i = 0; i < nums.length; i++) prefix[i + 1] = prefix[i] + nums[i];
        return prefix;
    }

    static long rangeSum(long[] prefix, int l, int r) {          // nums[l..r], both included
        return prefix[r + 1] - prefix[l];
    }

    // Minimum, maximum, gcd, AND, OR: operations where counting a value twice changes nothing.
    // Invariant: table[k][i] is the minimum of nums[i .. i + 2^k - 1] for every start i whose
    // block fits; a block of length 2^k is two blocks of length 2^(k-1). O(n log n) build.
    static int[][] buildSparse(int[] nums) {
        int n = nums.length;
        int levels = 32 - Integer.numberOfLeadingZeros(n);       // block lengths 1, 2, 4, ... <= n
        int[][] table = new int[levels][];
        table[0] = nums.clone();
        for (int k = 1; k < levels; k++) {
            int half = 1 << (k - 1);
            table[k] = new int[n - (1 << k) + 1];                // the starts whose block fits
            for (int i = 0; i + (1 << k) <= n; i++) {
                table[k][i] = Math.min(table[k - 1][i], table[k - 1][i + half]);   // what varies: the operation
            }
        }
        return table;
    }

    // O(1): with 2^k <= length < 2^(k+1), the block starting at l and the block ending at r
    // overlap and together cover [l, r] exactly. Overlap is harmless only for idempotent operations.
    static int rangeMin(int[][] table, int l, int r) {
        int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);    // floor(log2(length)), no doubles
        return Math.min(table[k][l], table[k][r - (1 << k) + 1]);
    }

    // A sparse table can still answer a sum: split [l, r] into disjoint power-of-two blocks,
    // largest first. O(log n) per query, so prefix sums are better for static sums; this exists
    // for operations that are associative but neither invertible nor idempotent.
    static long rangeSumDisjoint(long[][] sums, int l, int r) {
        long total = 0;
        for (int k = sums.length - 1; k >= 0; k--) {
            if (l + (1 << k) - 1 <= r) {                         // the block [l, l + 2^k - 1] fits
                total += sums[k][l];
                l += 1 << k;
            }
        }
        return total;
    }

    static long[][] buildSparseSums(int[] nums) {
        int n = nums.length;
        int levels = 32 - Integer.numberOfLeadingZeros(n);
        long[][] sums = new long[levels][];
        sums[0] = new long[n];
        for (int i = 0; i < n; i++) sums[0][i] = nums[i];
        for (int k = 1; k < levels; k++) {
            sums[k] = new long[n - (1 << k) + 1];
            for (int i = 0; i + (1 << k) <= n; i++) sums[k][i] = sums[k - 1][i] + sums[k - 1][i + (1 << (k - 1))];
        }
        return sums;
    }

    // All range updates first, all reads afterwards (offline): a difference array, O(n + q).
    // diff[l] += delta and diff[r + 1] -= delta; the running sum rebuilds the array.
    static long[] applyAll(int n, int[][] updates) {
        long[] diff = new long[n + 1];
        for (int[] u : updates) {
            diff[u[0]] += u[2];
            diff[u[1] + 1] -= u[2];
        }
        long[] out = new long[n];
        long running = 0;
        for (int i = 0; i < n; i++) out[i] = running += diff[i];
        return out;
    }
}
