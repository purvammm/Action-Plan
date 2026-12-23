class Hooks {
    // The judge's check: the returned k must be right, and nums[0..k) must hold the kept values
    // in any order. post returns [k, nums[0..k) sorted], so one exact comparison checks both.
    static Object post(Object result, Object[] args) {
        int k = (Integer) result;
        int[] nums = (int[]) args[0];
        if (k < 0 || k > nums.length) return List.of(k, "k is outside 0.." + nums.length);
        int[] kept = Arrays.copyOf(nums, k);
        Arrays.sort(kept);
        return List.of(k, kept);
    }
}
