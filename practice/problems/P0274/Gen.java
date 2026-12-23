class Gen {
    // The largest input: n = 5000 papers, each with 0 to 1000 citations.
    static Object[] perfInput0(Random rnd) {
        int[] citations = new int[5000];
        for (int i = 0; i < citations.length; i++) citations[i] = rnd.nextInt(1001);
        return new Object[]{citations};
    }

    // Every paper has 1000 citations, so the answer is 1000 (fewer than n).
    static Object[] perfInput1(Random rnd) {
        int[] citations = new int[5000];
        Arrays.fill(citations, 1000);
        return new Object[]{citations};
    }

    // Small inputs: up to 8 papers with 0 to 10 citations, so many counts exceed n.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] citations = new int[n];
        for (int i = 0; i < n; i++) citations[i] = rnd.nextInt(11);
        return new Object[]{citations};
    }
}
