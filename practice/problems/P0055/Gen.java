class Gen {
    // n = 10^4 random jump lengths from 0 to 10^5.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(100_001);
        return new Object[]{nums};
    }

    // Jumps of 2 everywhere, then three zeros: the last index cannot be reached, and a search that
    // tries every sequence of jumps meets a Fibonacci number of them first.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length - 3; i++) nums[i] = 2;
        return new Object[]{nums};
    }

    // Jumps of 1 everywhere: the answer is yes, but only after walking every index.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[10_000];
        java.util.Arrays.fill(nums, 1);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: n from 1 to 9, jumps from 0 to 3.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(9, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(4);
        return new Object[]{nums};
    }
}
