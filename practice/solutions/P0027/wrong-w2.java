// Wrong version w2 of P0027: Swapping in the last element, then moving on (generated from the reference by tools/run-java.mjs)
class Solution {
    public int removeElement(int[] nums, int val) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            if (nums[i] == val) {
                nums[i] = nums[n - 1];       // bring the last element here
                n--;                         // shrink, but the for loop still does i++
            }
        }
        return n;
    }
}
