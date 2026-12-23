class Brute {
    // Insertion sort: O(n^2) time, O(1) extra space, simple enough to check by eye.
    public int[] sortArray(int[] nums) {
        for (int i = 1; i < nums.length; i++) {
            int x = nums[i], j = i - 1;
            while (j >= 0 && nums[j] > x) {
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = x;
        }
        return nums;
    }
}
