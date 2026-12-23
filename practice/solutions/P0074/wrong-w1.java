// Wrong version w1 of P0074: Dividing by the number of rows (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean searchMatrix(int[][] matrix, int target) {
        int rows = matrix.length, cols = matrix[0].length;
        // Read the matrix row by row as one sorted array of rows * cols values:
        // flat index i is the cell (i / cols, i % cols).
        int lo = 0, hi = rows * cols;
        // Invariant: every flat index below lo holds a value < target; every index from hi on holds a value >= target.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int value = matrix[mid / rows][mid % rows];
            if (value >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo < rows * cols && matrix[lo / cols][lo % cols] == target;
    }
}
