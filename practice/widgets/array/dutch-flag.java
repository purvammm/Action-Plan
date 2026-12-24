// Mirror of the array/dutch-flag engine (src/app/widgets/array.js): a three-region partition
// with low, mid and high (LeetCode 75).
// Check: node tools/verify-widgets.mjs --only array/dutch-flag
class DutchFlag {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> sortColors(in.ints("nums")));
    }

    // @code-start
    static void sortColors(int[] nums) {
        int low = 0, mid = 0, high = nums.length - 1;
        Steps.after("Set up the regions", "low", low, "mid", mid, "high", high, "nums", nums); // @step
        while (mid <= high) {
            if (nums[mid] == 0) {
                swap(nums, low++, mid++);
                Steps.after("Place nums[mid]", "low", low, "mid", mid, "high", high, "nums", nums); // @step
            } else if (nums[mid] == 1) {
                mid++;
                Steps.after("Place nums[mid]", "low", low, "mid", mid, "high", high, "nums", nums); // @step
            } else {
                swap(nums, mid, high--);
                Steps.after("Place nums[mid]", "low", low, "mid", mid, "high", high, "nums", nums); // @step
            }
        }
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
    // @code-end
}
