class Gen {
    // The longest street, n = 100, random amounts from 0 to 400.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(401);
        return new Object[]{nums};
    }

    // n = 100 houses that all hold 400: the answer is 50 * 400 = 20 000.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100];
        Arrays.fill(nums, 400);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: 1 to 12 houses, amounts from 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(10);
        return new Object[]{nums};
    }
}
