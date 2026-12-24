class Gen {
    // 10^4 initial values and 10^4 adds, values in [-10^4, 10^4], k random in [1, nums.length + 1].
    static Object[] perfInput0(Random rnd) {
        int n = 10_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("KthLargest"); args.add(List.of(1 + rnd.nextInt(n + 1), nums));
        for (int i = 0; i < 10_000; i++) { ops.add("add"); args.add(List.of(rnd.nextInt(20_001) - 10_000)); }
        return new Object[]{ops, args};
    }

    // k = nums.length + 1 = 10 001 and 10^4 increasing adds: the heap holds k values and every add
    // evicts its root.
    static Object[] perfInput1(Random rnd) {
        int n = 10_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("KthLargest"); args.add(List.of(n + 1, nums));
        for (int i = 0; i < 10_000; i++) { ops.add("add"); args.add(List.of(-10_000 + 2 * i)); }
        return new Object[]{ops, args};
    }
}
