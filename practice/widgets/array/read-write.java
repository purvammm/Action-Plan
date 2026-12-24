// Mirror of the array/read-write engine (src/app/widgets/array.js): move zeroes with a read
// index and a write index (LeetCode 283), swapping each non-zero into the write slot.
// Check: node tools/verify-widgets.mjs --only array/read-write
class ReadWrite {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> moveZeroes(in.ints("nums")));
    }

    // @code-start
    static void moveZeroes(int[] nums) {
        int write = 0;
        Steps.after("Set up the indices", "write", write, "nums", nums); // @step
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] == 0) Steps.before("Skip a zero", "read", read, "write", write, "nums", nums); // @step
            if (nums[read] != 0) {
                int t = nums[write];
                nums[write] = nums[read];
                nums[read] = t;
                write++;
                Steps.after("Keep a non-zero", "read", read, "write", write, "nums", nums); // @step
            }
        }
    }
    // @code-end
}
