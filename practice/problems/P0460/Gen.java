class Gen {
    // 2 * 10^5 calls on a cache of capacity 10^4: half gets, half puts, keys in [0, 10^5],
    // values in [0, 10^9]. Most puts are new keys, so evictions are frequent once the cache is full.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("LFUCache"); args.add(List.of(10_000));
        for (int i = 0; i < 200_000; i++) {
            if (rnd.nextBoolean()) { ops.add("put"); args.add(List.of(rnd.nextInt(100_001), rnd.nextInt(1_000_000_001))); }
            else { ops.add("get"); args.add(List.of(rnd.nextInt(100_001))); }
        }
        return new Object[]{ops, args};
    }

    // Capacity 10^4; 10^4 warm-up puts of keys 0..9999 fill the cache, each key read 0 to 3 times.
    // Then puts cycle through the keys 10^4..10^5 until 2 * 10^5 calls. None of them is cached when
    // it is put (a new key has count 1, so it is evicted long before its key comes round again),
    // so every one of these puts evicts a key.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("LFUCache"); args.add(List.of(10_000));
        int calls = 0;
        for (int k = 0; k < 10_000; k++) {
            ops.add("put"); args.add(List.of(k, k)); calls++;
            int reads = rnd.nextInt(4);
            for (int r = 0; r < reads; r++) { ops.add("get"); args.add(List.of(k)); calls++; }
        }
        for (int i = 0; calls < 200_000; i++, calls++) { ops.add("put"); args.add(List.of(10_000 + i % 90_001, i)); }
        return new Object[]{ops, args};
    }
}
