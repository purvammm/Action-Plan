class Gen {
    // n = 3 * 10^4 sorted values in [-1000, 998], then 999 and 1000; target 1999.
    // No other pair can reach 1999, so the answer is the last two positions and lo walks the whole array.
    static Object[] perfInput0(Random rnd) {
        int n = 30_000;
        int[] numbers = new int[n];
        for (int i = 0; i < n - 2; i++) numbers[i] = rnd.nextInt(1999) - 1000;
        java.util.Arrays.sort(numbers, 0, n - 2);
        numbers[n - 2] = 999;
        numbers[n - 1] = 1000;
        return new Object[]{numbers, 1999};
    }

    // Even values everywhere except two odd ones, a and b; the target a + b is odd, so the only
    // pair that reaches it is (a, b), and it sits somewhere in the middle.
    static Object[] perfInput1(Random rnd) {
        int n = 30_000;
        int[] numbers = new int[n];
        for (int i = 0; i < n - 2; i++) numbers[i] = 2 * (rnd.nextInt(1001) - 500);
        int a = 2 * rnd.nextInt(250) + 1, b = -(2 * rnd.nextInt(250) + 1);
        numbers[n - 2] = a;
        numbers[n - 1] = b;
        java.util.Arrays.sort(numbers);
        return new Object[]{numbers, a + b};
    }

    // Small sorted inputs (n from 2 to 8, values in [-5, 5]) with exactly one pair that hits the target.
    static Object[] stressInput(Random rnd, int t) {
        while (true) {
            int n = 2 + rnd.nextInt(7);
            int[] numbers = new int[n];
            for (int i = 0; i < n; i++) numbers[i] = rnd.nextInt(11) - 5;
            java.util.Arrays.sort(numbers);
            int i = rnd.nextInt(n - 1), j = i + 1 + rnd.nextInt(n - 1 - i);
            int target = numbers[i] + numbers[j], pairs = 0;
            for (int x = 0; x < n; x++) for (int y = x + 1; y < n; y++) if (numbers[x] + numbers[y] == target) pairs++;
            if (pairs == 1) return new Object[]{numbers, target};
        }
    }
}
