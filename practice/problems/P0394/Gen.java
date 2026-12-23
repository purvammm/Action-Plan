class Gen {
    // Two levels of the largest count: 300 * 300 = 90 000 characters of output (the limit is 10^5).
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"300[300[a]]"};
    }

    // Five levels of count 8 with a letter at every level: 70 216 characters of output.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"8[a8[b8[c8[d8[ef]]]]]"};
    }

    // Small random encodings: letters and k[...] groups, nesting depth at most 3, counts 1 to 12
    // (so two-digit counts appear), total length at most 30 as the constraints require.
    static Object[] stressInput(Random rnd, int t) {
        while (true) {
            String e = group(rnd, 0);
            if (!e.isEmpty() && e.length() <= 30) return new Object[]{e};
        }
    }

    static String group(Random rnd, int depth) {
        StringBuilder b = new StringBuilder();
        int parts = 1 + rnd.nextInt(3);
        for (int p = 0; p < parts; p++) {
            if (depth < 3 && rnd.nextInt(3) > 0) {
                int k = rnd.nextInt(4) == 0 ? 10 + rnd.nextInt(3) : 1 + rnd.nextInt(3);
                b.append(k).append('[').append(group(rnd, depth + 1)).append(']');
            } else {
                for (int r = 1 + rnd.nextInt(2); r > 0; r--) b.append((char) ('a' + rnd.nextInt(3)));
            }
        }
        return b.toString();
    }
}
