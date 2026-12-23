class Gen {
    // n distinct values from (-10^4, 10^4) in ascending order, built by skipping random gaps.
    static int[] genSorted(Random rnd, int n, int lo, int hi) {
        int[] all = new int[hi - lo + 1];
        for (int i = 0; i < all.length; i++) all[i] = lo + i;
        for (int i = all.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = all[i]; all[i] = all[j]; all[j] = t; }
        int[] nums = Arrays.copyOf(all, n);
        Arrays.sort(nums);
        return nums;
    }

    // n = 10^4 sorted distinct values; the target is one of them.
    static Object[] perfInput0(Random rnd) {
        int[] nums = genSorted(rnd, 10_000, -9_999, 9_999);
        return new Object[]{nums, nums[rnd.nextInt(nums.length)]};
    }

    // n = 10^4 even values in ascending order; the target is odd, so it is absent.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = -9_998 + 2 * i;
        return new Object[]{nums, 2 * rnd.nextInt(9_000) - 8_999};
    }

    // Small inputs: up to 12 distinct values in [-20, 20]; the target may be absent or out of range.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        return new Object[]{genSorted(rnd, n, -20, 20), rnd.nextInt(45) - 22};
    }
}
