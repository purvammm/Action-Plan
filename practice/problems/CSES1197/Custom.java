class Custom {
    // Any negative cycle is accepted. The first token (YES or NO) must match the reference, because
    // whether a negative cycle exists has only one right answer. After YES, the printed nodes
    // v1 v2 ... vk v1 must be valid node numbers, v1..vk must be distinct, every consecutive pair must
    // be joined by an edge in that direction, and the total length must be negative (for parallel
    // edges, the shortest one is used).
    static boolean custom(String input, String expected, String actual) {
        try {
            String[] exp = expected.trim().split("\\s+"), act = actual.trim().split("\\s+");
            if (act.length == 0 || !act[0].equals(exp[0])) return false;
            if (exp[0].equals("NO")) return act.length == 1;
            StringTokenizer st = new StringTokenizer(input);
            int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
            Map<Long, Long> shortest = new HashMap<>();
            for (int i = 0; i < m; i++) {
                long a = Long.parseLong(st.nextToken()), b = Long.parseLong(st.nextToken()), c = Long.parseLong(st.nextToken());
                shortest.merge(a * (n + 1) + b, c, Math::min);
            }
            int k = act.length - 1;                       // printed nodes, the first one repeated at the end
            if (k < 2) return false;
            int[] cyc = new int[k];
            for (int i = 0; i < k; i++) {
                cyc[i] = Integer.parseInt(act[i + 1]);
                if (cyc[i] < 1 || cyc[i] > n) return false;
            }
            if (cyc[0] != cyc[k - 1]) return false;
            Set<Integer> seen = new HashSet<>();
            for (int i = 0; i + 1 < k; i++) if (!seen.add(cyc[i])) return false;
            long total = 0;
            for (int i = 0; i + 1 < k; i++) {
                Long c = shortest.get((long) cyc[i] * (n + 1) + cyc[i + 1]);
                if (c == null) return false;
                total += c;
            }
            return total < 0;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
