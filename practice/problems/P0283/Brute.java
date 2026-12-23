class Brute {
    // Collects the non-zeros in order into a second array (the rest stays 0) and copies it back.
    // O(n) extra space, which the task forbids; as an oracle it only has to be obviously correct.
    public void moveZeroes(int[] nums) {
        int[] copy = new int[nums.length];
        int k = 0;
        for (int x : nums) if (x != 0) copy[k++] = x;
        System.arraycopy(copy, 0, nums, 0, nums.length);
    }
}
