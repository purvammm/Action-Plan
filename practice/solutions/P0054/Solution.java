import java.util.*;

class Solution {
    public List<Integer> spiralOrder(int[][] matrix) {
        List<Integer> order = new ArrayList<>();
        int top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;
        // Invariant: the elements not yet listed are exactly rows top..bottom, columns left..right.
        while (top <= bottom && left <= right) {
            for (int c = left; c <= right; c++) order.add(matrix[top][c]);        // top row, left to right
            top++;
            Trace.row("side", "top row", "top", top, "bottom", bottom, "left", left, "right", right, "order", new ArrayList<>(order)); // @trace
            for (int r = top; r <= bottom; r++) order.add(matrix[r][right]);      // right column, downwards
            right--;
            Trace.row("side", "right column", "top", top, "bottom", bottom, "left", left, "right", right, "order", new ArrayList<>(order)); // @trace
            if (top <= bottom) {                                                  // a bottom row is still left
                for (int c = right; c >= left; c--) order.add(matrix[bottom][c]); // bottom row, right to left
                bottom--;
                Trace.row("side", "bottom row", "top", top, "bottom", bottom, "left", left, "right", right, "order", new ArrayList<>(order)); // @trace
            }
            if (left <= right) {                                                  // a left column is still left
                for (int r = bottom; r >= top; r--) order.add(matrix[r][left]);   // left column, upwards
                left++;
                Trace.row("side", "left column", "top", top, "bottom", bottom, "left", left, "right", right, "order", new ArrayList<>(order)); // @trace
            }
        }
        return order;
    }
}
