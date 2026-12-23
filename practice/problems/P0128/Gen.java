class Gen {
    // n = 100 000 random values in [-10^9, 10^9]: almost every run has length 1.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(2_000_000_001) - 1_000_000_000;
        return new Object[]{nums};
    }

    // n = 100 000 consecutive values in shuffled order: one run of 100 000.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int start = rnd.nextInt(2_000_000_001 - n) - 1_000_000_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = start + i;
        shuffle(rnd, nums);
        return new Object[]{nums};
    }

    // n = 100 000: a run of 50 000 values plus 50 000 more copies of the run's smallest value.
    static Object[] perfInput2(Random rnd) {
        int half = 50_000;
        int start = rnd.nextInt(1_000_000) - 500_000;
        int[] nums = new int[2 * half];
        for (int i = 0; i < half; i++) nums[i] = start + i;
        for (int i = half; i < 2 * half; i++) nums[i] = start;
        shuffle(rnd, nums);
        return new Object[]{nums};
    }

    static void shuffle(Random rnd, int[] a) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
    }

    // Stress inputs: 0 to 12 values from -6 to 6, so duplicates and runs are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(13, 2 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(13) - 6;
        return new Object[]{nums};
    }
}
