class Brute {
    // Compare every pair i < j: n(n - 1)/2 comparisons, O(1) extra space.
    public boolean containsDuplicate(int[] nums) {
        for (int i = 0; i < nums.length; i++)
            for (int j = i + 1; j < nums.length; j++)
                if (nums[i] == nums[j]) return true;
        return false;
    }
}
