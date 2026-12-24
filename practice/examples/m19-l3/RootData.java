// Lesson 19.3 · Try it: extra data per set must be added into the root that stays a root.
public class RootData {
    static int[] parent, size;
    static long[] riders;

    static int find(int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }

    static void union(int a, int b, boolean buggy) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        if (buggy) riders[rb] += riders[ra];               // into the root that was just hung below
        else riders[ra] += riders[rb];
    }

    static void run(boolean buggy) {
        parent = new int[]{0, 1, 2};
        size = new int[]{1, 1, 1};
        riders = new long[]{10, 20, 30};
        union(0, 1, buggy);
        union(1, 2, buggy);
        System.out.println((buggy ? "riders[rb] += riders[ra]: " : "riders[ra] += riders[rb]: ") + "group total " + riders[find(2)]);
    }

    public static void main(String[] args) {
        run(true);
        run(false);
    }
}
