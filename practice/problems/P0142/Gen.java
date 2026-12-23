class Gen {
    // 10^4 nodes (the maximum), the tail links to the head: a = 0, the cycle is the whole list.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{values(rnd), 0};
    }

    // 10^4 nodes, the tail points to itself: a = 9999 nodes before a cycle of one.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{values(rnd), 9_999};
    }

    // 10^4 nodes, the tail links to a random index in the middle.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{values(rnd), 2_500 + rnd.nextInt(5_000)};
    }

    static int[] values(Random rnd) {
        int[] vals = new int[10_000];
        for (int i = 0; i < vals.length; i++) vals[i] = rnd.nextInt(200_001) - 100_000;
        return vals;
    }
}
