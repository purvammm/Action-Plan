class Gen {
    static Object[] perfInput0(Random rnd) {             // 10^4 nodes, the tail links to node 0
        int[] vals = new int[10_000];
        for (int i = 0; i < vals.length; i++) vals[i] = rnd.nextInt(200_001) - 100_000;
        return new Object[]{vals, 0};
    }
    static Object[] perfInput1(Random rnd) {             // 10^4 equal values, no cycle
        return new Object[]{new int[10_000], -1};
    }
}
