class Gen {
    // The largest row: 300 random values from 0 to 100.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[300];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(101);
        return new Object[]{nums};
    }

    // 300 balloons of 100: the largest possible total, still well inside an int.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[300];
        Arrays.fill(nums, 100);
        return new Object[]{nums};
    }

    // Small rows for the stress test: 1 to 7 balloons with values from 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(7, 1 + t / 40));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(10);
        return new Object[]{nums};
    }
}
