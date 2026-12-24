class Custom {
    // Accepts any valid set of new roads. The first number must equal the expected k, the smallest
    // possible (the number of groups minus one). Then exactly k roads must follow, each between two
    // different cities from 1 to n, and the old roads together with the new ones must connect
    // every city.
    static boolean custom(String input, String expected, String actual) {
        String[] exp = expected.trim().split("\\s+"), act = actual.trim().split("\\s+");
        int want = Integer.parseInt(exp[0]), k;
        try { k = Integer.parseInt(act[0]); } catch (NumberFormatException e) { return false; }
        if (k != want || act.length != 1 + 2 * k) return false;
        String[] tok = input.trim().split("\\s+");
        int n = Integer.parseInt(tok[0]), m = Integer.parseInt(tok[1]);
        int[] parent = new int[n + 1];
        for (int v = 1; v <= n; v++) parent[v] = v;
        int groups = n;
        for (int i = 0; i < m; i++) if (join(parent, Integer.parseInt(tok[2 + 2 * i]), Integer.parseInt(tok[3 + 2 * i]))) groups--;
        for (int i = 0; i < k; i++) {
            int a, b;
            try { a = Integer.parseInt(act[1 + 2 * i]); b = Integer.parseInt(act[2 + 2 * i]); } catch (NumberFormatException e) { return false; }
            if (a < 1 || a > n || b < 1 || b > n || a == b) return false;
            if (join(parent, a, b)) groups--;
        }
        return groups == 1;
    }

    static int root(int[] parent, int v) {
        while (parent[v] != v) { parent[v] = parent[parent[v]]; v = parent[v]; }
        return v;
    }

    static boolean join(int[] parent, int a, int b) {
        int ra = root(parent, a), rb = root(parent, b);
        if (ra == rb) return false;
        parent[ra] = rb;
        return true;
    }
}
