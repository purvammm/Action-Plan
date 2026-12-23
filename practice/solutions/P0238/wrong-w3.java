// Wrong version w3 of P0238: Multiplying all the others for each index (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            int p = 1;
            for (int j = 0; j < n; j++) if (j != i) p *= nums[j];   // n - 1 multiplications per index
            answer[i] = p;
        }
        return answer;
    }
}
