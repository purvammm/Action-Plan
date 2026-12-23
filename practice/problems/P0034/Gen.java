class Gen {
    // n = 10^5 copies of the target: the answer is [0, n - 1].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, 123_456_789);
        return new Object[]{nums, 123_456_789};
    }

    // n = 10^5 sorted values in [-10^9, 10^9] with long runs of equal values; the target occurs.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(2_001) * 1_000_000 - 1_000_000_000;
        Arrays.sort(nums);
        return new Object[]{nums, nums[rnd.nextInt(n)]};
    }

    // Small inputs: 0 to 10 sorted values in [-3, 3] and a target in [-4, 4].
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(11, 2 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        Arrays.sort(nums);
        return new Object[]{nums, rnd.nextInt(9) - 4};
    }
}
