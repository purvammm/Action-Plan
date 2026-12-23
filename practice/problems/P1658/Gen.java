class Gen {
    // n = 10^5 values in [1, 10^4]; x = the total minus the middle element, so almost everything
    // must be removed and a search over every split has to look at about n^2 / 2 pairs.
    static Object[] perfInput0(Random rnd) {
        int[] nums = reduceValues(rnd, 100_000);
        int total = 0;
        for (int v : nums) total += v;
        return new Object[]{nums, total - nums[50_000]};
    }

    // n = 10^5 values; x = the sum of a random prefix and a random suffix.
    static Object[] perfInput1(Random rnd) {
        int[] nums = reduceValues(rnd, 100_000);
        int a = rnd.nextInt(30_000), b = rnd.nextInt(30_000), x = 0;
        for (int i = 0; i < a; i++) x += nums[i];
        for (int i = 0; i < b; i++) x += nums[nums.length - 1 - i];
        return new Object[]{nums, Math.max(x, 1)};
    }

    // n = 10^5 values; x = the whole total: every element must go.
    static Object[] perfInput2(Random rnd) {
        int[] nums = reduceValues(rnd, 100_000);
        int total = 0;
        for (int v : nums) total += v;
        return new Object[]{nums, total};
    }

    // Small inputs: n from 1 to 8, values in [1, 4], x from 1 to the total + 2.
    static Object[] stressInput(Random rnd, int t) {
        int[] nums = new int[1 + rnd.nextInt(8)];
        int total = 0;
        for (int i = 0; i < nums.length; i++) { nums[i] = 1 + rnd.nextInt(4); total += nums[i]; }
        return new Object[]{nums, 1 + rnd.nextInt(total + 2)};
    }

    static int[] reduceValues(Random rnd, int n) {
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(10_000);
        return nums;
    }
}
