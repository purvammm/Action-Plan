import java.util.function.DoublePredicate;

class MatrixAndRealTemplates {
    // A matrix whose rows, read one after another, form one sorted sequence (LeetCode 74):
    // lower bound over flat ids [0, rows * cols), reading id i as cell (i / cols, i % cols).
    // Invariant: every flat id below lo holds a value < target; every id from hi on holds a value >= target.
    static boolean contains(int[][] matrix, int target) {
        int rows = matrix.length, cols = matrix[0].length;
        int lo = 0, hi = rows * cols;                         // rows * cols <= 10^4 here; use long if it can pass 2^31 - 1
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (matrix[mid / cols][mid % cols] >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo < rows * cols && matrix[lo / cols][lo % cols] == target;
    }

    // Rows sorted and columns sorted (LeetCode 240 and 378): count the cells <= x with a staircase walk
    // from the bottom-left corner, O(rows + cols).
    static long countAtMost(int[][] m, long x) {
        int r = m.length - 1, c = 0;
        long count = 0;
        while (r >= 0 && c < m[0].length) {
            if (m[r][c] <= x) { count += r + 1; c++; }       // the whole column above (r, c) is <= x
            else r--;                                         // the rest of row r is > x
        }
        return count;
    }

    // Binary search on the VALUE: the k-th smallest cell is the smallest v with countAtMost(v) >= k.
    static long kthSmallest(int[][] m, long k) {
        long lo = m[0][0], hi = m[m.length - 1][m[0].length - 1];
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;                    // also fine for negative values
            if (countAtMost(m, mid) >= k) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // Integer square root: the first r with r * r > x, minus one; r * r in long.
    static long isqrt(long x) {
        long lo = 0, hi = Math.min(x, 3_037_000_499L) + 1;   // 3037000499^2 < 2^63 - 1
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;
            if (mid * mid > x) hi = mid;
            else lo = mid + 1;
        }
        return lo - 1;
    }

    // Real-valued search: ok is false ... false, true ... true on [lo, hi], ok(hi) true.
    // Invariant: ok(lo) is false (or lo is the left end), ok(hi) is true. Each step halves hi - lo,
    // so ceil(log2((hi - lo) / eps)) steps reach a width eps. A fixed 100 steps shrinks the width
    // to (hi - lo) / 2^100 or to the gap between neighbouring doubles, and always ends, unlike
    // while (hi - lo > eps) with an eps smaller than that gap.
    static double smallestThatWorks(double lo, double hi, DoublePredicate ok) {
        for (int step = 0; step < 100; step++) {
            double mid = lo + (hi - lo) / 2;
            if (ok.test(mid)) hi = mid;
            else lo = mid;                                    // no + 1: reals have no next value
        }
        return hi;
    }
}
