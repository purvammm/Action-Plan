class Gen {
    // The largest input: n = 1000 values in [0, 10^6] and k = 50.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[1000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(1_000_001);
        return new Object[]{nums, 50};
    }

    // n = 1000 values of 10^6 in one piece: the answer is 10^9, the largest possible sum.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[1000];
        Arrays.fill(nums, 1_000_000);
        return new Object[]{nums, 1};
    }

    // Small inputs: up to 9 values in [0, 10] (zeros included) and k from 1 to n.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(9, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(11);
        return new Object[]{nums, 1 + rnd.nextInt(n)};
    }
}
