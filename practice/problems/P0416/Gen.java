class Gen {
    // The largest input: 200 random values from 1 to 100.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[200];
        for (int i = 0; i < nums.length; i++) nums[i] = 1 + rnd.nextInt(100);
        return new Object[]{nums};
    }

    // 199 twos and one 4: the total 402 is even, but half of it, 201, is odd, so no subset of even
    // numbers reaches it. A search over subsets meets an astronomical number of them first.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[200];
        Arrays.fill(nums, 2);
        nums[199] = 4;
        return new Object[]{nums};
    }

    // 200 copies of 100: the largest total, 20 000, and the answer is yes.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[200];
        Arrays.fill(nums, 100);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: 1 to 12 values from 1 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(9);
        return new Object[]{nums};
    }
}
