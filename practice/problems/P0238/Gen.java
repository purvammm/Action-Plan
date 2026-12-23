class Gen {
    // n = 100 000 values of +1 or -1, with 30 entries of +2 or -2 at random places, so every
    // prefix and suffix product stays within 2^30 as the problem guarantees.
    static Object[] perfInput0(Random rnd) {
        int[] nums = plusMinusOne(rnd, 100_000);
        for (int k = 0; k < 30; ) {
            int p = rnd.nextInt(nums.length);
            if (Math.abs(nums[p]) == 1) { nums[p] *= 2; k++; }   // 30 different places
        }
        return new Object[]{nums};
    }

    // n = 100 000 values of +1 or -1 with exactly one zero: dividing a total product fails here.
    static Object[] perfInput1(Random rnd) {
        int[] nums = plusMinusOne(rnd, 100_000);
        nums[rnd.nextInt(nums.length)] = 0;
        return new Object[]{nums};
    }

    static int[] plusMinusOne(Random rnd, int n) {
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextBoolean() ? 1 : -1;
        return nums;
    }

    // Stress inputs: 2 to 8 values from -3 to 3, zeros included.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(7);
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums};
    }
}
