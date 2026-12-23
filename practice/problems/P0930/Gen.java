class Gen {
    // n = 3 * 10^4 random 0s and 1s, goal = n / 4.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[30_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(2);
        return new Object[]{nums, 7_500};
    }

    // n = 3 * 10^4 zeros and goal 0: every one of the 450 015 000 subarrays counts.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[30_000], 0};
    }

    // n = 3 * 10^4 ones and goal 15 000: 15 001 subarrays.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[30_000];
        java.util.Arrays.fill(nums, 1);
        return new Object[]{nums, 15_000};
    }

    // Small inputs: n from 1 to 10 zeros and ones, goal from 0 to n.
    static Object[] stressInput(Random rnd, int t) {
        int[] nums = new int[1 + rnd.nextInt(10)];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(2);
        return new Object[]{nums, rnd.nextInt(nums.length + 1)};
    }
}
