class Solution {
    public boolean searchMatrix(int[][] matrix, int target) {
        int rows = matrix.length, cols = matrix[0].length;
        // Read the matrix row by row as one sorted array of rows * cols values:
        // flat index i is the cell (i / cols, i % cols).
        int lo = 0, hi = rows * cols;
        // Invariant: every flat index below lo holds a value < target; every index from hi on holds a value >= target.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int value = matrix[mid / cols][mid % cols];
            Trace.row("lo", lo, "hi", hi, "mid", mid, "cell", new int[]{mid / cols, mid % cols}, "value", value); // @trace
            if (value >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo < rows * cols && matrix[lo / cols][lo % cols] == target;
    }
}
