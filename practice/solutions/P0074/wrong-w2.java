// Wrong version w2 of P0074: Choosing the row by the wrong boundary (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean searchMatrix(int[][] matrix, int target) {
        int rows = matrix.length, cols = matrix[0].length;
        int lo = 0, hi = rows - 1;
        while (lo < hi) {                              // the first row whose first value is >= target
            int mid = lo + (hi - lo) / 2;
            if (matrix[mid][0] >= target) hi = mid;
            else lo = mid + 1;
        }
        int[] row = matrix[lo];
        int left = 0, right = cols;
        while (left < right) {                         // the usual lower bound inside that row
            int mid = left + (right - left) / 2;
            if (row[mid] >= target) right = mid;
            else left = mid + 1;
        }
        return left < cols && row[left] == target;
    }
}
