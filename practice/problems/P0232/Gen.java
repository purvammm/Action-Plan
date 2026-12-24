class Gen {
    // LeetCode allows only 100 calls, which cannot tell O(1) from O(n) per call. These tests use
    // 2 * 10^5 calls to check the follow-up: amortised O(1) per call. Values stay in [1, 9].

    // 10^5 pushes, then 10^5 pops and a final empty(): the queue is long while items leave.
    static Object[] perfInput0(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MyQueue"); args.add(List.of());
        for (int i = 0; i < 100_000; i++) { ops.add("push"); args.add(List.of(1 + rnd.nextInt(9))); }
        for (int i = 0; i < 100_000; i++) { ops.add("pop"); args.add(List.of()); }
        ops.add("empty"); args.add(List.of());
        return new Object[]{ops, args};
    }

    // 2 * 10^5 random calls: push 55%, pop 25%, peek 15%, empty 5%; pop and peek only when the
    // queue is not empty (the contract promises that).
    static Object[] perfInput1(Random rnd) {
        List<String> ops = new ArrayList<>();
        List<List<Object>> args = new ArrayList<>();
        ops.add("MyQueue"); args.add(List.of());
        int size = 0;
        for (int i = 0; i < 200_000; i++) {
            int r = rnd.nextInt(100);
            if (r < 55 || size == 0 && r < 95) { ops.add("push"); args.add(List.of(1 + rnd.nextInt(9))); size++; }
            else if (r < 80) { ops.add("pop"); args.add(List.of()); size--; }
            else if (r < 95) { ops.add("peek"); args.add(List.of()); }
            else { ops.add("empty"); args.add(List.of()); }
        }
        return new Object[]{ops, args};
    }
}
