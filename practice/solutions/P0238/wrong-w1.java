// Wrong version w1 of P0238: Dividing the total product (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] productExceptSelf(int[] nums) {
        int total = 1;
        for (int x : nums) total *= x;
        int[] answer = new int[nums.length];
        for (int i = 0; i < nums.length; i++) answer[i] = total / nums[i];   // breaks on a zero
        return answer;
    }
}
