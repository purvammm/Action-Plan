class Gen {
    // n = 10^4 random values in [-1000, 1000].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(2001) - 1000;
        return new Object[]{nums};
    }

    // n = 10^4 ones: the sides are i and 9999 - i, never equal, so the whole array is scanned.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10_000];
        Arrays.fill(nums, 1);
        return new Object[]{nums};
    }

    // n = 10^4 with the only pivot at the last index: pairs (a, -a) with a in [1, 999], one 0,
    // then 1000. Index i is a pivot earlier only if some a equalled the last value, which cannot happen.
    static Object[] perfInput2(Random rnd) {
        int n = 10_000;
        int[] nums = new int[n];
        for (int i = 0; i + 1 < n - 1; i += 2) { int a = 1 + rnd.nextInt(999); nums[i] = a; nums[i + 1] = -a; }
        nums[n - 2] = 0;                             // n - 1 is odd, so one zero completes the prefix
        nums[n - 1] = 1000;
        return new Object[]{nums};
    }

    // Small inputs for the stress test: n from 1 to 8, values in [-2, 2], so pivots are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(5) - 2;
        return new Object[]{nums};
    }
}
