class Gen {
    // The largest input: n = 45. Without a memo the recursion makes about 2.3 * 10^9 calls.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{45};
    }

    // Stress inputs: any n from 1 to 45.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{1 + rnd.nextInt(45)};
    }
}
