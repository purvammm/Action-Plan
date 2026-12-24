class Gen {
    // 5 * 10^4 calls: addNum and findMedian alternate, values random in [-10^5, 10^5].
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MedianFinder"); args.add(List.of());
        for (int i = 0; i < 25_000; i++) {
            ops.add("addNum"); args.add(List.of(rnd.nextInt(200_001) - 100_000));
            ops.add("findMedian"); args.add(List.of());
        }
        return new Object[]{ops, args};
    }

    // 4 * 10^4 adds in increasing order (every number lands in the upper half first), then
    // 10^4 medians.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MedianFinder"); args.add(List.of());
        for (int i = 0; i < 40_000; i++) { ops.add("addNum"); args.add(List.of(-100_000 + 5 * i)); }
        for (int i = 0; i < 10_000; i++) { ops.add("findMedian"); args.add(List.of()); }
        return new Object[]{ops, args};
    }
}
