// Wrong version w2 of P0169: Following the latest run (generated from the reference by tools/run-java.mjs)
class Solution {
    public int majorityElement(int[] nums) {
        // Invariant: after reading nums[0..i), that prefix splits into `votes` unpaired copies
        // of `candidate` plus (i - votes) / 2 disjoint pairs, each pair holding two different values.
        int candidate = nums[0], votes = 0;
        for (int i = 0; i < nums.length; i++) {
            if (votes == 0) candidate = nums[i];            // nothing unpaired: start a new block
            if (nums[i] == candidate) votes++; else { candidate = nums[i]; votes = 1; }   // switches on every mismatch
        }
        return candidate;                                   // the majority cannot be cancelled out
    }
}
