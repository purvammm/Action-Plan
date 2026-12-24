// Mirror of the array/container engine (src/app/widgets/array.js): container with most water,
// moving the shorter side (LeetCode 11).
// Check: node tools/verify-widgets.mjs --only array/container
class Container {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> maxArea(in.ints("height")));
    }

    // @code-start
    static int maxArea(int[] height) {
        int left = 0, right = height.length - 1, best = 0;
        Steps.after("Set up the pointers", "left", left, "right", right, "best", best); // @step
        while (left < right) {
            int area = (right - left) * Math.min(height[left], height[right]);
            best = Math.max(best, area);
            Steps.after("Measure the container", "left", left, "right", right, "area", area, "best", best); // @step
            if (height[left] < height[right]) {
                left++;
                Steps.after("Move the shorter side", "left", left, "right", right, "area", area, "best", best); // @step
            } else {
                right--;
                Steps.after("Move the shorter side", "left", left, "right", right, "area", area, "best", best); // @step
            }
        }
        Steps.before("Return the answer", "left", left, "right", right, "best", best); // @step
        return best;
    }
    // @code-end
}
