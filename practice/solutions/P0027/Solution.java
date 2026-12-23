class Solution {
    public int removeElement(int[] nums, int val) {
        // Invariant: nums[0..k) holds, in their original order, the values of nums[0..i) that
        // are not val. k <= i, so a write to nums[k] never lands on a value not yet read.
        int k = 0;                                   // write index: the next free slot
        for (int i = 0; i < nums.length; i++) {      // read index: every element once
            if (nums[i] != val) {
                nums[k] = nums[i];                   // write first...
                k++;                                 // ...then move the write index
            }
            Trace.row("i", i, "nums[i]", nums[i], "kept", nums[i] != val, "k", k, "nums", nums.clone()); // @trace
        }
        return k;                                    // survivors are in nums[0..k)
    }
}
