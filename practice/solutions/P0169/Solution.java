class Solution {
    public int majorityElement(int[] nums) {
        // Invariant: after reading nums[0..i), that prefix splits into `votes` unpaired copies
        // of `candidate` plus (i - votes) / 2 disjoint pairs, each pair holding two different values.
        int candidate = nums[0], votes = 0;
        for (int i = 0; i < nums.length; i++) {
            if (votes == 0) candidate = nums[i];            // nothing unpaired: start a new block
            votes += nums[i] == candidate ? 1 : -1;         // a different value cancels one copy
            Trace.row("i", i, "nums[i]", nums[i], "candidate", candidate, "votes", votes, "cancelled pairs", (i + 1 - votes) / 2); // @trace
        }
        return candidate;                                   // the majority cannot be cancelled out
    }
}
