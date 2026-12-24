class Gen {
    static String[] genDigits(Random rnd) {
        List<String> set = new ArrayList<>();
        for (int c = 1; c <= 9; c++) if (rnd.nextInt(2) == 0) set.add(String.valueOf(c));
        if (set.isEmpty()) set.add(String.valueOf(1 + rnd.nextInt(9)));
        return set.toArray(new String[0]);
    }

    // All nine digits and the largest n, 10^9: 435 848 049 numbers.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{new String[]{"1", "2", "3", "4", "5", "6", "7", "8", "9"}, 1_000_000_000};
    }

    // Three digits and n = 10^9: a loop over every number up to n does 10^9 checks.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new String[]{"1", "4", "9"}, 1_000_000_000};
    }

    // A random digit set and a random n below 10^9.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{genDigits(rnd), 100_000_000 + rnd.nextInt(900_000_000)};
    }

    // Small inputs for the stress test: a random digit set and n up to 5000.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{genDigits(rnd), 1 + rnd.nextInt(5000)};
    }
}
