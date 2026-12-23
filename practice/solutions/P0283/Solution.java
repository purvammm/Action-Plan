class Solution {
    public void moveZeroes(int[] nums) {
        // Invariant: nums[0..write) holds the non-zeros of nums[0..read) in their original order,
        // and nums[write..read) holds only zeros.
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            int value = nums[read]; // @trace
            if (nums[read] != 0) {
                int t = nums[write];                  // a zero, or nums[read] itself when write == read
                nums[write] = nums[read];
                nums[read] = t;
                write++;
            }
            Trace.row("read", read, "nums[read]", value, "action", value != 0 ? "swap with nums[" + (write - 1) + "]" : "skip (zero)", "write", write, "nums", nums.clone()); // @trace
        }
    }
}
