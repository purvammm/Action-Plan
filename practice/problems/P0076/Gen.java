class Gen {
    // s = 60 000 a's, one b, 39 999 c's; t = 30 000 a's and one b. The only shortest window is
    // a[30 000..59 999] + b, so the answer is unique; starting again from every index is very slow here.
    static Object[] perfInput0(Random rnd) {
        String s = "a".repeat(60_000) + "b" + "c".repeat(39_999);
        return new Object[]{s, "a".repeat(30_000) + "b"};
    }

    // 10^5 random lower-case letters with each upper-case letter planted exactly once; t = A..Z.
    // Every window must contain all 26 planted positions, so the shortest window is unique.
    static Object[] perfInput1(Random rnd) {
        char[] s = new char[100_000];
        for (int i = 0; i < s.length; i++) s[i] = (char) ('a' + rnd.nextInt(26));
        java.util.Set<Integer> used = new java.util.HashSet<>();
        for (char c = 'A'; c <= 'Z'; c++) {
            int p = rnd.nextInt(s.length);
            while (!used.add(p)) p = rnd.nextInt(s.length);
            s[p] = c;
        }
        return new Object[]{new String(s), "ABCDEFGHIJKLMNOPQRSTUVWXYZ"};
    }

    // 100 groups of the letters a, b, c, 1000 positions apart, in a background of d..z. Group spans
    // are a shuffle of 3..102, so exactly one group gives the shortest window.
    static Object[] perfInput2(Random rnd) {
        char[] s = new char[100_000];
        for (int i = 0; i < s.length; i++) s[i] = (char) ('d' + rnd.nextInt(23));
        int[] span = new int[100];
        for (int g = 0; g < 100; g++) span[g] = g + 3;
        for (int g = 99; g > 0; g--) { int j = rnd.nextInt(g + 1); int x = span[g]; span[g] = span[j]; span[j] = x; }
        for (int g = 0; g < 100; g++) {
            int start = 1000 * g + 400, end = start + span[g] - 1, mid = start + 1 + rnd.nextInt(span[g] - 2);
            char[] abc = {'a', 'b', 'c'};
            for (int k = 2; k > 0; k--) { int j = rnd.nextInt(k + 1); char x = abc[k]; abc[k] = abc[j]; abc[j] = x; }
            s[start] = abc[0]; s[mid] = abc[1]; s[end] = abc[2];
        }
        return new Object[]{new String(s), "abc"};
    }

    // Small inputs over "abc" whose shortest window is unique (or does not exist), as the problem promises.
    static Object[] stressInput(Random rnd, int t) {
        while (true) {
            String s = windowText(rnd, 1 + rnd.nextInt(10)), p = windowText(rnd, 1 + rnd.nextInt(4));
            if (shortestWindows(s, p) <= 1) return new Object[]{s, p};
        }
    }

    static String windowText(Random rnd, int len) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < len; i++) b.append("abc".charAt(rnd.nextInt(3)));
        return b.toString();
    }

    // How many different windows have the shortest covering length (0 if none covers t).
    static int shortestWindows(String s, String t) {
        int[] need = new int[128];
        for (char c : t.toCharArray()) need[c]++;
        int best = Integer.MAX_VALUE, ties = 0;
        for (int i = 0; i < s.length(); i++) {
            int[] have = new int[128];
            int covered = 0;
            for (int j = i; j < s.length(); j++) {
                if (++have[s.charAt(j)] <= need[s.charAt(j)]) covered++;
                if (covered == t.length()) {
                    int len = j - i + 1;
                    if (len < best) { best = len; ties = 1; } else if (len == best) ties++;
                    break;
                }
            }
        }
        return ties;
    }
}
