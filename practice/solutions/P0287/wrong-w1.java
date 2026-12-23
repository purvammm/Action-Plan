// Wrong version w1 of P0287: The sum formula (generated from the reference by tools/run-java.mjs)
class Solution {
    public int findDuplicate(int[] nums) {
        int n = nums.length - 1;
        long sum = 0;
        for (int x : nums) sum += x;
        return (int) (sum - (long) n * (n + 1) / 2);   // assumes every other value appears once
    }
}
