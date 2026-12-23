class Gen {
    // The largest input: 1000 nodes with values in [-10^4, 10^4] (many repeats); each random
    // pointer is null with probability 1/10, otherwise it refers to a random node.
    static Object[] perfInput0(Random rnd) {
        int n = 1000;
        List<Object> pairs = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            Integer r = rnd.nextInt(10) == 0 ? null : rnd.nextInt(n);
            pairs.add(Arrays.asList(rnd.nextInt(20_001) - 10_000, r));
        }
        return new Object[]{pairs};
    }

    // 1000 nodes with the same value whose random pointers all refer to the last node.
    static Object[] perfInput1(Random rnd) {
        int n = 1000;
        List<Object> pairs = new ArrayList<>();
        for (int i = 0; i < n; i++) pairs.add(Arrays.asList(7, n - 1));
        return new Object[]{pairs};
    }
}
