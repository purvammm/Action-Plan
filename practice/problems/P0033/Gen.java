class Gen {
    // n distinct values from [lo, hi] in ascending order, then rotated left by r positions.
    static int[] genRotated(Random rnd, int n, int lo, int hi, int r) {
        int[] all = new int[hi - lo + 1];
        for (int i = 0; i < all.length; i++) all[i] = lo + i;
        for (int i = all.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = all[i]; all[i] = all[j]; all[j] = t; }
        int[] sorted = Arrays.copyOf(all, n);
        Arrays.sort(sorted);
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sorted[(i + r) % n];
        return nums;
    }

    // n = 5000 distinct even values rotated at a random point; the target is one of them.
    static Object[] perfInput0(Random rnd) {
        int[] nums = genRotated(rnd, 5_000, -5_000, 4_999, rnd.nextInt(5_000));
        for (int i = 0; i < nums.length; i++) nums[i] *= 2;
        return new Object[]{nums, nums[rnd.nextInt(nums.length)]};
    }

    // The same shape with an odd target, so it is absent.
    static Object[] perfInput1(Random rnd) {
        int[] nums = genRotated(rnd, 5_000, -5_000, 4_999, rnd.nextInt(5_000));
        for (int i = 0; i < nums.length; i++) nums[i] *= 2;
        return new Object[]{nums, 2 * rnd.nextInt(4_000) - 3_999};
    }

    // Small inputs: up to 10 distinct values in [-10, 10], any rotation, any target in [-11, 11].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        return new Object[]{genRotated(rnd, n, -10, 10, rnd.nextInt(n)), rnd.nextInt(23) - 11};
    }
}
