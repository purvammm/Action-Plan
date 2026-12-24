// Wrong version w1 of P0198: Taking every other house (generated from the reference by tools/run-java.mjs)
class Solution {
    public int rob(int[] nums) {
        int even = 0, odd = 0;
        for (int i = 0; i < nums.length; i++) {
            if (i % 2 == 0) even += nums[i];
            else odd += nums[i];
        }
        return Math.max(even, odd);                       // every other house, from house 0 or from house 1
    }
}
