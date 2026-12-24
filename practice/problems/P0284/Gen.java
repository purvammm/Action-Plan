class Gen {
    // 1000 values in [1, 1000] and 1000 random calls; peek and next are only called while an
    // element remains, as the contract promises.
    static Object[] perfInput0(Random rnd) {
        int n = 1000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(1000);
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("PeekingIterator"); args.add(List.of(nums));
        int left = n;
        for (int c = 0; c < 1000; c++) {
            int kind = left == 0 ? 0 : rnd.nextInt(3);
            if (kind == 0) ops.add("hasNext");
            else if (kind == 1) ops.add("peek");
            else { ops.add("next"); left--; }
            args.add(List.of());
        }
        return new Object[]{ops, args};
    }

    // 1000 values and 1000 calls: peek and next alternate through the first 500 values.
    static Object[] perfInput1(Random rnd) {
        int n = 1000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(1000);
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("PeekingIterator"); args.add(List.of(nums));
        for (int i = 0; i < 500; i++) { ops.add("peek"); args.add(List.of()); ops.add("next"); args.add(List.of()); }
        return new Object[]{ops, args};
    }
}
