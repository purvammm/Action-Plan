class Gen {
    // n = 100 000: a shuffled permutation of 1..n with the repeated value in the last two places.
    // Comparing every pair has to scan almost all n^2 / 2 pairs before it finds them.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int d = 1 + rnd.nextInt(n);
        int[] perm = shuffledOneTo(rnd, n);
        int[] nums = new int[n + 1];
        int k = 0;
        for (int x : perm) if (x != d) nums[k++] = x;
        nums[n - 1] = d;
        nums[n] = d;
        return new Object[]{nums};
    }

    // n = 100 000: one value fills half of the array, the rest are distinct.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int d = 1 + rnd.nextInt(n);
        return new Object[]{withCopies(rnd, n, d, n / 2 + 1)};
    }

    // n = 100 000: the walk 0 -> nums[0] -> ... visits every index, with a tail of n/2 steps
    // and a cycle of n/2 + 1 indices, the longest walk Floyd's method can meet.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] order = shuffledOneTo(rnd, n);         // x(1), ..., x(n) in walk order
        int[] nums = new int[n + 1];
        int prev = 0;
        for (int x : order) { nums[prev] = x; prev = x; }
        nums[prev] = order[n / 2 - 1];                // close the cycle at x(n/2): the repeated value
        return new Object[]{nums};
    }

    static int[] shuffledOneTo(Random rnd, int n) {
        int[] p = new int[n];
        for (int i = 0; i < n; i++) p[i] = i + 1;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = p[i]; p[i] = p[j]; p[j] = t; }
        return p;
    }

    // n + 1 values in [1, n]: `copies` copies of d and distinct other values, shuffled.
    static int[] withCopies(Random rnd, int n, int d, int copies) {
        int[] others = shuffledOneTo(rnd, n);
        int[] nums = new int[n + 1];
        int k = 0;
        for (int c = 0; c < copies; c++) nums[k++] = d;
        for (int x : others) { if (k == n + 1) break; if (x != d) nums[k++] = x; }
        for (int i = n; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = nums[i]; nums[i] = nums[j]; nums[j] = t; }
        return nums;
    }

    // Small inputs for the stress test: n from 1 to 8, the repeated value appearing 2 to n + 1 times.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int d = 1 + rnd.nextInt(n);
        int copies = 2 + rnd.nextInt(n);              // 2 .. n + 1
        return new Object[]{withCopies(rnd, n, d, copies)};
    }
}
