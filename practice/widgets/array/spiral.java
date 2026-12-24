// Mirror of the array/spiral engine (src/app/widgets/array.js): spiral order with four shrinking
// bounds (LeetCode 54), as in the reference solution of P0054: the cells not listed yet are
// always rows top..bottom and columns left..right; the bottom row and the left column are walked
// only while that rectangle still has them. One step per side, after its bound moves.
// Check: node tools/verify-widgets.mjs --only array/spiral
import java.util.*;

class Spiral {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> spiralOrder(in.intRows("matrix")));
    }

    // @code-start
    static List<Integer> spiralOrder(int[][] matrix) {
        List<Integer> out = new ArrayList<>();
        int top = 0, bottom = matrix.length - 1;
        int left = 0, right = matrix[0].length - 1;
        Steps.after("Set the four bounds", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
        while (top <= bottom && left <= right) {
            for (int c = left; c <= right; c++) {
                out.add(matrix[top][c]);
            }
            top++;
            Steps.after("Walk the top row, left to right", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            for (int r = top; r <= bottom; r++) {
                out.add(matrix[r][right]);
            }
            right--;
            Steps.after("Walk the right column, downwards", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            if (top > bottom) Steps.before("Walk the bottom row, right to left", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            if (top <= bottom) {
                for (int c = right; c >= left; c--) {
                    out.add(matrix[bottom][c]);
                }
                bottom--;
                Steps.after("Walk the bottom row, right to left", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            }
            if (left > right) Steps.before("Walk the left column, upwards", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            if (left <= right) {
                for (int r = bottom; r >= top; r--) {
                    out.add(matrix[r][left]);
                }
                left++;
                Steps.after("Walk the left column, upwards", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
            }
        }
        Steps.before("Return the order", "top", top, "bottom", bottom, "left", left, "right", right, "out", out); // @step
        return out;
    }
    // @code-end
}
