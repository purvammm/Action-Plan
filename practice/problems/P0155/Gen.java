class Gen {
    // 3 * 10^4 random calls (LeetCode's maximum) with values anywhere in the int range: push 40%,
    // pop, top and getMin 20% each; pop, top and getMin only on a non-empty stack.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MinStack"); args.add(List.of());
        int size = 0;
        for (int i = 0; i < 30_000; i++) {
            int r = rnd.nextInt(100);
            if (r < 40 || size == 0) { ops.add("push"); args.add(List.of(rnd.nextInt())); size++; }
            else if (r < 60) { ops.add("pop"); args.add(List.of()); size--; }
            else if (r < 80) { ops.add("top"); args.add(List.of()); }
            else { ops.add("getMin"); args.add(List.of()); }
        }
        return new Object[]{ops, args};
    }

    // 2 * 10^5 calls, beyond LeetCode's 3 * 10^4, to check that every call is O(1): 10^5 pushes,
    // then 5 * 10^4 pairs of getMin and pop while the stack is still long.
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MinStack"); args.add(List.of());
        for (int i = 0; i < 100_000; i++) { ops.add("push"); args.add(List.of(rnd.nextInt(2_000_001) - 1_000_000)); }
        for (int i = 0; i < 50_000; i++) {
            ops.add("getMin"); args.add(List.of());
            ops.add("pop"); args.add(List.of());
        }
        return new Object[]{ops, args};
    }
}
