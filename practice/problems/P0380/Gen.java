class Gen {
    // 2 * 10^5 calls: 10^5 inserts of values from a range of 5 * 10^4 (so about 60% are repeats
    // and return false), then 10^5 calls mixing remove, insert and getRandom.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("RandomizedSet"); args.add(List.of());
        for (int k = 0; k < 100_000; k++) { ops.add("insert"); args.add(List.of(rnd.nextInt(50_000) - 25_000)); }
        for (int k = 0; k < 100_000; k++) {
            int r = rnd.nextInt(3);
            if (r == 0) { ops.add("remove"); args.add(List.of(rnd.nextInt(50_000) - 25_000)); }
            else if (r == 1) { ops.add("insert"); args.add(List.of(rnd.nextInt(50_000) - 25_000)); }
            else { ops.add("getRandom"); args.add(List.of()); }
        }
        return new Object[]{ops, args, 1};
    }

    // 10^5 inserts of distinct values spread over the whole int range, then 99 999 getRandom calls
    // on a set of 10^5 elements.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("RandomizedSet"); args.add(List.of());
        Set<Integer> used = new HashSet<>();
        while (used.size() < 100_000) {
            int v = rnd.nextInt();
            if (used.add(v)) { ops.add("insert"); args.add(List.of(v)); }
        }
        for (int k = 0; k < 99_999; k++) { ops.add("getRandom"); args.add(List.of()); }
        return new Object[]{ops, args, 1};
    }
}
