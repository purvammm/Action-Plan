// Mirror of the array/trap-two-pointers engine (src/app/widgets/array.js): trapping rain water
// with two pointers and running maxima (LeetCode 42).
// Check: node tools/verify-widgets.mjs --only array/trap-two-pointers
class TrapTwoPointers {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> trap(in.ints("height")));
    }

    // @code-start
    static int trap(int[] height) {
        int left = 0, right = height.length - 1;
        int leftMax = 0, rightMax = 0, water = 0;
        Steps.after("Set up the pointers", "left", left, "right", right, "leftMax", leftMax, "rightMax", rightMax, "water", water); // @step
        while (left < right) {
            if (height[left] < height[right]) {
                leftMax = Math.max(leftMax, height[left]);
                Steps.after("Pick the lower side", "left", left, "right", right, "leftMax", leftMax, "rightMax", rightMax, "water", water); // @step
                water += leftMax - height[left];
                left++;
                Steps.after("Add its water and move", "left", left, "right", right, "leftMax", leftMax, "rightMax", rightMax, "water", water); // @step
            } else {
                rightMax = Math.max(rightMax, height[right]);
                Steps.after("Pick the lower side", "left", left, "right", right, "leftMax", leftMax, "rightMax", rightMax, "water", water); // @step
                water += rightMax - height[right];
                right--;
                Steps.after("Add its water and move", "left", left, "right", right, "leftMax", leftMax, "rightMax", rightMax, "water", water); // @step
            }
        }
        Steps.before("Return the answer", "left", left, "right", right, "water", water); // @step
        return water;
    }
    // @code-end
}
