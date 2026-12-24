class Solution {
    public int jump(int[] nums) {
        int jumps = 0, layerEnd = 0, farthest = 0;
        // Invariant: indices 0..layerEnd are exactly those reachable in at most `jumps` jumps, and
        // after index i, farthest is the farthest index reachable from 0..i in one more jump.
        for (int i = 0; i < nums.length - 1; i++) {        // no jump is needed from the last index
            farthest = Math.max(farthest, i + nums[i]);
            if (i == layerEnd) {                           // the whole layer has been scanned
                jumps++;
                layerEnd = farthest;                       // the next layer ends at the best reach
            }
            Trace.row("i", i, "i + nums[i]", i + nums[i], "farthest", farthest, "layerEnd", layerEnd, "jumps", jumps); // @trace
        }
        return jumps;
    }
}
