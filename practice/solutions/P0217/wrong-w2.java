// Wrong version w2 of P0217: Comparing neighbours without sorting (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean containsDuplicate(int[] nums) {
        for (int i = 0; i + 1 < nums.length; i++)
            if (nums[i] == nums[i + 1]) return true;     // only finds copies that sit side by side
        return false;
    }
}
