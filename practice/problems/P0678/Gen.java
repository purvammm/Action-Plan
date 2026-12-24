class Gen {
    // 97 stars, then three '(' that nothing can close: false, but a search over the stars
    // meets about 3^97 choices before it can say so.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"*".repeat(97) + "((("};
    }

    // The longest input, random characters.
    static Object[] perfInput1(Random rnd) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 100; i++) sb.append("()*".charAt(rnd.nextInt(3)));
        return new Object[]{sb.toString()};
    }

    // 50 '(' followed by 50 stars: true, every star closes one bracket.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{"(".repeat(50) + "*".repeat(50)};
    }

    // Small inputs for the stress test: length 1 to 10, the three characters at random.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 30));
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append("()*".charAt(rnd.nextInt(3)));
        return new Object[]{sb.toString()};
    }
}
