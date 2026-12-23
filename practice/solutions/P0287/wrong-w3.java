// Wrong version w3 of P0287: Returning the phase 1 meeting point (generated from the reference by tools/run-java.mjs)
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
        } while (slow != fast);

        return slow;                                  // where the two pointers met
    }
}
