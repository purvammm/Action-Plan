class Gen {
    // 2 * 10^5 operations on a cache of capacity 3000 with keys in [0, 10^4).
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("LRUCache"); args.add(List.of(3000));
        for (int i = 0; i < 200_000; i++) {
            if (rnd.nextBoolean()) { ops.add("put"); args.add(List.of(rnd.nextInt(10_000), rnd.nextInt(100_000))); }
            else { ops.add("get"); args.add(List.of(rnd.nextInt(10_000))); }
        }
        return new Object[]{ops, args};
    }

    // Capacity 3000 and keys 0, 1, ..., 3000, 0, 1, ...: once the cache is full, every put is a
    // new key, so every put evicts; a get of the key just evicted follows every 100th put.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("LRUCache"); args.add(List.of(3000));
        for (int i = 0; i < 200_000; i++) {
            ops.add("put"); args.add(List.of(i % 3001, rnd.nextInt(100_000)));
            if (i % 100 == 99) { ops.add("get"); args.add(List.of((i + 1) % 3001)); }
        }
        return new Object[]{ops, args};
    }
}
