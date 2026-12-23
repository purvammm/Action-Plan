// Wrong version w1 of P0169: Never replacing the candidate (generated from the reference by tools/run-java.mjs)
class Solution {
    public int majorityElement(int[] nums) {
        // Invariant: after reading nums[0..i), that prefix splits into `votes` unpaired copies
        // of `candidate` plus (i - votes) / 2 disjoint pairs, each pair holding two different values.
        int candidate = nums[0], votes = 0;
        for (int i = 0; i < nums.length; i++) {
            votes += nums[i] == candidate ? 1 : -1;         // a different value cancels one copy
        }
        return candidate;                                   // the majority cannot be cancelled out
    }
}
