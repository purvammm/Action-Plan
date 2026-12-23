class Solution {
    public int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        // Pass 1 invariant: answer[i] = nums[0] * ... * nums[i - 1], the product to the left of i.
        answer[0] = 1;                                // the empty product
        for (int i = 1; i < n; i++) {
            answer[i] = answer[i - 1] * nums[i - 1];
            Trace.row("pass", "left to right", "i", i, "product used", answer[i], "answer", answer.clone()); // @trace
        }
        // Pass 2 invariant: right = nums[i + 1] * ... * nums[n - 1], the product to the right of i.
        int right = 1;
        for (int i = n - 1; i >= 0; i--) {
            answer[i] *= right;                       // use right first ...
            Trace.row("pass", "right to left", "i", i, "product used", right, "answer", answer.clone()); // @trace
            right *= nums[i];                         // ... then let it include nums[i]
        }
        return answer;
    }
}
