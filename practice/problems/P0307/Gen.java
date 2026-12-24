class Gen {
    // n = 3 * 10^4 values in [-100, 100], then 3 * 10^4 calls: random updates and random ranges.
    static Object[] perfInput0(Random rnd) {
        int n = 30_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(201) - 100;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("NumArray"); args.add(List.of(nums));
        for (int k = 0; k < 30_000; k++) {
            if (rnd.nextBoolean()) { ops.add("update"); args.add(List.of(rnd.nextInt(n), rnd.nextInt(201) - 100)); }
            else {
                int l = rnd.nextInt(n), r = rnd.nextInt(n);
                ops.add("sumRange"); args.add(List.of(Math.min(l, r), Math.max(l, r)));
            }
        }
        return new Object[]{ops, args};
    }

    // n = 3 * 10^4 values, then 1.5 * 10^4 rounds of one update and one sum over the whole array.
    static Object[] perfInput1(Random rnd) {
        int n = 30_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(201) - 100;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("NumArray"); args.add(List.of(nums));
        for (int k = 0; k < 15_000; k++) {
            ops.add("update"); args.add(List.of(rnd.nextInt(n), rnd.nextInt(201) - 100));
            ops.add("sumRange"); args.add(List.of(0, n - 1));
        }
        return new Object[]{ops, args};
    }
}
