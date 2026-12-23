class Gen {
    // The largest input: n = 100 values in [0, 50], with val drawn from the same range.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(51);
        return new Object[]{nums, rnd.nextInt(51)};
    }
}
