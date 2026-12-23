class Gen {
    // n = 300 (the largest allowed) random values in {0, 1, 2}.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[300];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(3);
        return new Object[]{nums};
    }

    // Small inputs: n from 1 to 10.
    static Object[] stressInput(Random rnd, int t) {
        int[] nums = new int[1 + rnd.nextInt(10)];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(3);
        return new Object[]{nums};
    }
}
