// Mirror of the array/dedupe-sorted engine (src/app/widgets/array.js): remove duplicates from
// a sorted array in place with a read index and a write index (LeetCode 26).
// Check: node tools/verify-widgets.mjs --only array/dedupe-sorted
class DedupeSorted {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> removeDuplicates(in.ints("nums")));
    }

    // @code-start
    static int removeDuplicates(int[] nums) {
        if (nums.length == 0) {
            Steps.before("Return the answer", "nums", nums); // @step
            return 0;
        }
        int write = 1;
        Steps.after("Set up the indices", "write", write, "nums", nums); // @step
        for (int read = 1; read < nums.length; read++) {
            if (nums[read] == nums[write - 1]) Steps.before("Skip a repeat", "read", read, "write", write, "nums", nums); // @step
            if (nums[read] != nums[write - 1]) {
                nums[write] = nums[read];
                write++;
                Steps.after("Keep a new value", "read", read, "write", write, "nums", nums); // @step
            }
        }
        Steps.before("Return the answer", "write", write, "nums", nums); // @step
        return write;
    }
    // @code-end
}
