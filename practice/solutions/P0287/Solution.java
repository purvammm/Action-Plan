class Solution {
    public int findDuplicate(int[] nums) {
        // Read nums as arrows: index i points to index nums[i]. Every value is in [1, n], so no
        // arrow points to index 0 and the walk 0, nums[0], nums[nums[0]], ... runs along a tail
        // into a cycle. The cycle's entrance has two incoming arrows: it is the repeated value.

        // Phase 1 invariant: after t moves, slow is t steps along the walk and fast is 2t steps.
        int slow = 0, fast = 0;
        do {
            slow = nums[slow];
            fast = nums[nums[fast]];
            Trace.row("phase", 1, "slow", slow, "fast", fast, "entry", "-"); // @trace
        } while (slow != fast);

        // Phase 2 invariant: slow is t steps ahead of entry, and t is a whole number of laps.
        int entry = 0;
        while (entry != slow) {
            entry = nums[entry];
            slow = nums[slow];
            Trace.row("phase", 2, "slow", slow, "fast", "-", "entry", entry); // @trace
        }
        return entry;
    }
}
