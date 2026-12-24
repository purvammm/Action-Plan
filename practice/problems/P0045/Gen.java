class Gen {
    // Makes the last index reachable by turning a zero at the end of the reach into a 1.
    static int[] reachable(int[] nums) {
        int farthest = 0;
        for (int i = 0; i < nums.length - 1; i++) {
            if (i == farthest && i + nums[i] <= i) nums[i] = 1;
            farthest = Math.max(farthest, i + nums[i]);
        }
        return nums;
    }

    // n = 10^4 random jumps from 0 to 1000, repaired so the end is reachable.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(1001);
        return new Object[]{reachable(nums)};
    }

    // n = 10^4 jumps of 1: 9 999 jumps, one layer per index.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10_000];
        Arrays.fill(nums, 1);
        return new Object[]{nums};
    }

    // n = 10^4 short random jumps from 0 to 3, repaired: thousands of layers of different widths.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(4);
        return new Object[]{reachable(nums)};
    }

    // Small inputs for the stress test: n from 1 to 10, jumps from 0 to 4, end reachable.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(5);
        return new Object[]{reachable(nums)};
    }
}
