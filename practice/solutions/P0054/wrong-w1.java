// Wrong version w1 of P0054: No check before the bottom row (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> spiralOrder(int[][] matrix) {
        List<Integer> order = new ArrayList<>();
        int top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;
        // Invariant: the elements not yet listed are exactly rows top..bottom, columns left..right.
        while (top <= bottom && left <= right) {
            for (int c = left; c <= right; c++) order.add(matrix[top][c]);        // top row, left to right
            top++;
            for (int r = top; r <= bottom; r++) order.add(matrix[r][right]);      // right column, downwards
            right--;
            for (int c = right; c >= left; c--) order.add(matrix[bottom][c]);     // runs even when no row is left
            bottom--;
            if (left <= right) {                                                  // a left column is still left
                for (int r = bottom; r >= top; r--) order.add(matrix[r][left]);   // left column, upwards
                left++;
            }
        }
        return order;
    }
}
