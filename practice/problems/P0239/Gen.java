class Gen {
    // n = 10^5 (the maximum) random values in [-10^4, 10^4] with k = 5 * 10^4: scanning every
    // window costs k * (n - k + 1), about 2.5 * 10^9 comparisons, the worst case for that approach.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{ nums, 50_000 };
    }

    // n = 10^5 values rising slowly (each value five times, from -10^4 to 9 999), k = 5 * 10^4. A max-heap
    // keeps the oldest, smallest values near the end of its array, so PriorityQueue.remove(Object),
    // a linear search, walks almost the whole heap for every step.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = i / 5 - 10_000;
        return new Object[]{ nums, 50_000 };
    }

    // n = 10^5 values falling in runs of 20 000 (from 10^4 down to -9 999), k = 20 000: the deque
    // holds a whole window most of the time, and the front expires on almost every step.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = 10_000 - i % 20_000;
        return new Object[]{ nums, 20_000 };
    }

    // Small inputs for the stress test: up to 8 values in [-3, 3] and any k from 1 to n.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{ nums, 1 + rnd.nextInt(n) };
    }
}
