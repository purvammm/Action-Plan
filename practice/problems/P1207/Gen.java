class Gen {
    // n = 1000: 43 values with counts 1 to 43 (946 elements) and one value with count 54.
    // Every count is different, so every value is checked.
    static Object[] perfInput0(Random rnd) {
        List<Integer> values = new ArrayList<>();
        for (int v = -1000; v <= 1000; v++) values.add(v);
        Collections.shuffle(values, rnd);
        int[] arr = new int[1000];
        int pos = 0;
        for (int c = 1; c <= 43; c++) for (int k = 0; k < c; k++) arr[pos++] = values.get(c);
        while (pos < 1000) arr[pos++] = values.get(0);              // count 54
        for (int i = arr.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return new Object[]{arr};
    }

    // n = 1000 with only two values, 500 copies each: equal counts far above 127.
    static Object[] perfInput1(Random rnd) {
        int[] arr = new int[1000];
        for (int i = 0; i < arr.length; i++) arr[i] = i % 2 == 0 ? -1000 : 1000;
        return new Object[]{arr};
    }

    // Small inputs: n from 1 to 10, values in [-3, 3].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        int[] arr = new int[n];
        for (int i = 0; i < n; i++) arr[i] = rnd.nextInt(7) - 3;
        return new Object[]{arr};
    }
}
