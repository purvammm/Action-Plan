class Gen {
    // Picks the smallest k >= want whose answer is unique: the k-th and (k+1)-th frequencies differ.
    static int genUniqueK(int[] nums, int want) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        int d = freq.size();
        int[] f = new int[d];
        int i = 0;
        for (int c : freq.values()) f[i++] = c;
        Arrays.sort(f);                                  // ascending; the k-th largest is f[d - k]
        int k = Math.min(want, d);
        while (k < d && f[d - k] == f[d - k - 1]) k++;
        return k;
    }

    // n = 10^5 random values in [-10^4, 10^4]: about 20 000 distinct values, each about five times.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{nums, genUniqueK(nums, 10)};
    }

    // n = 10^5 copies of one value: its frequency is n, the largest bucket.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, -42);
        return new Object[]{nums, 1};
    }

    // Small inputs: up to 12 values in [-3, 3], with k chosen so that the answer is unique.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums, genUniqueK(nums, 1 + rnd.nextInt(n))};
    }
}
