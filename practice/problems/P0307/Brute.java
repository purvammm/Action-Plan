class Brute {
    // A plain copy of the array: O(1) update, O(right - left + 1) per sum. Obviously correct.
    private final int[] a;

    public Brute(int[] nums) { a = nums.clone(); }

    public void update(int index, int val) { a[index] = val; }

    public int sumRange(int left, int right) {
        int sum = 0;
        for (int i = left; i <= right; i++) sum += a[i];
        return sum;
    }
}
