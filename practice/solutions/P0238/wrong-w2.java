// Wrong version w2 of P0238: Updating right before using it (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        // Pass 1 invariant: answer[i] = nums[0] * ... * nums[i - 1], the product to the left of i.
        answer[0] = 1;                                // the empty product
        for (int i = 1; i < n; i++) {
            answer[i] = answer[i - 1] * nums[i - 1];
        }
        // Pass 2 invariant: right = nums[i + 1] * ... * nums[n - 1], the product to the right of i.
        int right = 1;
        for (int i = n - 1; i >= 0; i--) {
            right *= nums[i];                         // right now includes nums[i] itself
            answer[i] *= right;
        }
        return answer;
    }
}
