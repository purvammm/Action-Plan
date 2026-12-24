class Gen {
    // n distinct coach numbers in [1, 10^9], shuffled.
    static int[] coaches(Random rnd, int n) {
        int[] c = new int[n];
        for (int i = 0; i < n; i++) c[i] = i * 9_999 + 1 + rnd.nextInt(9_999);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = c[i]; c[i] = c[j]; c[j] = t; }
        return c;
    }

    // An exit order produced by random legal moves, so the answer is true.
    static int[] reachable(int[] entry, Random rnd) {
        int n = entry.length, in = 0, out = 0, size = 0;
        int[] stack = new int[n], exit = new int[n];
        while (out < n) {
            if (in < n && (size == 0 || rnd.nextBoolean())) stack[size++] = entry[in++];
            else exit[out++] = stack[--size];
        }
        return exit;
    }

    // n = 10^5, a reachable exit order made by random moves.
    static Object[] perfInput0(Random rnd) {
        int[] entry = coaches(rnd, 100_000);
        return new Object[]{entry, reachable(entry, rnd)};
    }

    // n = 10^5: every coach enters before the first one leaves (the exit order is the reverse).
    static Object[] perfInput1(Random rnd) {
        int[] entry = coaches(rnd, 100_000);
        int[] exit = new int[entry.length];
        for (int i = 0; i < entry.length; i++) exit[i] = entry[entry.length - 1 - i];
        return new Object[]{entry, exit};
    }

    // n = 10^5: the first half of the coaches waits in the siding while the second half passes
    // straight through (each leaves as soon as it enters); then the waiting half leaves, except that
    // the last two are swapped, so the answer is false.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000, h = n / 2;
        int[] entry = coaches(rnd, n);
        int[] exit = new int[n];
        int k = 0;
        for (int i = h; i < n; i++) exit[k++] = entry[i];
        for (int i = h - 1; i >= 0; i--) exit[k++] = entry[i];
        int t = exit[n - 1]; exit[n - 1] = exit[n - 2]; exit[n - 2] = t;
        return new Object[]{entry, exit};
    }

    // Small inputs for the stress test: up to 7 coaches, half the time a reachable order and half
    // the time a random rearrangement; numbers above 127 so that boxed comparisons matter.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(7, 1 + t / 40));
        int[] entry = new int[n];
        for (int i = 0; i < n; i++) entry[i] = 1000 + i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int x = entry[i]; entry[i] = entry[j]; entry[j] = x; }
        int[] exit;
        if (rnd.nextBoolean()) exit = reachable(entry, rnd);
        else {
            exit = entry.clone();
            for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int x = exit[i]; exit[i] = exit[j]; exit[j] = x; }
        }
        return new Object[]{entry, exit};
    }
}
