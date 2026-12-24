class Gen {
    static final String OPEN = "([{", CLOSE = ")]}";

    // n = 10^4 (the maximum): 5000 brackets of mixed kinds opened, then all closed in order.
    static Object[] perfInput0(Random rnd) {
        StringBuilder b = new StringBuilder();
        int[] kinds = new int[5000];
        for (int i = 0; i < 5000; i++) { kinds[i] = rnd.nextInt(3); b.append(OPEN.charAt(kinds[i])); }
        for (int i = 4999; i >= 0; i--) b.append(CLOSE.charAt(kinds[i]));
        return new Object[]{ b.toString() };
    }

    // n = 10^4: a random valid string, with the very last bracket replaced by a wrong one.
    static Object[] perfInput1(Random rnd) {
        char[] s = balanced(5000, rnd);
        char last = s[s.length - 1];
        s[s.length - 1] = last == ')' ? ']' : ')';
        return new Object[]{ new String(s) };
    }

    // Small strings for the stress test: a balanced string of up to 4 pairs, then (in three cases
    // out of four) two neighbours swapped, one bracket changed, or the string cut short.
    static Object[] stressInput(Random rnd, int t) {
        char[] s = balanced(1 + rnd.nextInt(Math.min(4, 1 + t / 50)), rnd);
        int mode = rnd.nextInt(4);
        if (mode == 1) { int i = rnd.nextInt(s.length - 1); char x = s[i]; s[i] = s[i + 1]; s[i + 1] = x; }
        else if (mode == 2) s[rnd.nextInt(s.length)] = "()[]{}".charAt(rnd.nextInt(6));
        String str = new String(s);
        if (mode == 3) str = str.substring(0, 1 + rnd.nextInt(str.length()));
        return new Object[]{ str };
    }

    static char[] balanced(int pairs, Random rnd) {
        StringBuilder b = new StringBuilder();
        ArrayDeque<Integer> open = new ArrayDeque<>();
        int opened = 0;
        while (b.length() < 2 * pairs) {
            if (opened < pairs && (open.isEmpty() || rnd.nextBoolean())) {
                int k = rnd.nextInt(3);
                open.push(k);
                b.append(OPEN.charAt(k));
                opened++;
            } else b.append(CLOSE.charAt(open.pop()));
        }
        return b.toString().toCharArray();
    }
}
