class Gen {
    // n = 10^5 random values from -10^4 to 10^4.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{nums};
    }

    // n = 10^5 copies of -10^4: the answer is a single element.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, -10_000);
        return new Object[]{nums};
    }

    // n = 10^5 copies of 10^4: the whole array, 10^9, still inside the int range.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, 10_000);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: n from 1 to 10, values from -5 to 5.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(11) - 5;
        return new Object[]{nums};
    }
}
