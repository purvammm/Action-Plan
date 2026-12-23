class Gen {
    // n = 50 000 values in [-10^9, 10^9]; one value fills 25 001 places, the rest are random; shuffled.
    static Object[] perfInput0(Random rnd) {
        int n = 50_000, major = rnd.nextInt(2_000_000_001) - 1_000_000_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = i <= n / 2 ? major : rnd.nextInt(2_000_000_001) - 1_000_000_000;
        majorityShuffle(nums, rnd);
        return new Object[]{nums};
    }

    // The worst order for "count each value": 24 999 different values first, then the majority.
    static Object[] perfInput1(Random rnd) {
        int n = 50_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = i < n / 2 - 1 ? i + 1 : -7;
        return new Object[]{nums};
    }

    // Small inputs: n from 1 to 9, values in [-3, 3], one value planted more than n / 2 times.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(9), major = rnd.nextInt(7) - 3;
        int copies = n / 2 + 1 + rnd.nextInt(n - n / 2);
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = i < copies ? major : rnd.nextInt(7) - 3;
        majorityShuffle(nums, rnd);
        return new Object[]{nums};
    }

    static void majorityShuffle(int[] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
    }
}
