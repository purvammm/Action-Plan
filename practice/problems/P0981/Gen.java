class Gen {
    // 10^5 sets spread over 100 keys (timestamps 50, 100, 150, ...), then 10^5 gets at random times.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("TimeMap"); args.add(List.of());
        for (int i = 1; i <= 100_000; i++) { ops.add("set"); args.add(List.of("k" + rnd.nextInt(100), "v" + i, 50 * i)); }
        for (int i = 0; i < 100_000; i++) { ops.add("get"); args.add(List.of("k" + rnd.nextInt(100), 1 + rnd.nextInt(10_000_000))); }
        return new Object[]{ops, args};
    }

    // 10^5 sets on one key, then 10^5 gets near the start of its history: far from the newest version.
    // No random numbers here: a wrong version's separating run regenerates this input with another seed.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("TimeMap"); args.add(List.of());
        for (int i = 1; i <= 100_000; i++) { ops.add("set"); args.add(List.of("station", "s" + i, 100 * i)); }
        for (int i = 0; i < 100_000; i++) { ops.add("get"); args.add(List.of("station", 1 + (int) ((long) i * 7_919 % 100_000))); }
        return new Object[]{ops, args};
    }
}
