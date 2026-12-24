// Lesson 19.1 · Try it: a union without the "same root" check, on three stations.
public class SameRootGuard {
    static int[] parent, size;
    static int components;

    static int find(int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }

    static void union(int a, int b, boolean guard) {
        int ra = find(a), rb = find(b);
        if (guard && ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        components--;
    }

    static void run(boolean guard) {
        parent = new int[]{0, 1, 2};
        size = new int[]{1, 1, 1};
        components = 3;
        union(0, 1, guard);
        union(1, 0, guard);
        System.out.println((guard ? "with the check:    " : "without the check: ") + "components " + components + ", size of 0's group " + size[find(0)]);
    }

    public static void main(String[] args) {
        run(false);
        run(true);
    }
}
