class Gen {
    // 10 000 calls (the maximum): random puts, gets and removes with keys and values in [0, 10^6].
    static Object[] perfInput0(Random rnd) {
        return calls(rnd, 10_000, 1_000_001, 1);
    }

    // 10 000 calls on keys that are multiples of 1024, so their low bits are all zero and only
    // the high-bit mixing in indexFor separates them.
    static Object[] perfInput1(Random rnd) {
        return calls(rnd, 10_000, 977, 1024);
    }

    static Object[] calls(Random rnd, int count, int keyChoices, int keyStep) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MyHashMap"); args.add(List.of());
        for (int i = 0; i < count; i++) {
            int key = rnd.nextInt(keyChoices) * keyStep;
            int r = rnd.nextInt(10);
            if (r < 5) { ops.add("put"); args.add(List.of(key, rnd.nextInt(1_000_001))); }
            else if (r < 8) { ops.add("get"); args.add(List.of(key)); }
            else { ops.add("remove"); args.add(List.of(key)); }
        }
        return new Object[]{ops, args};
    }
}
