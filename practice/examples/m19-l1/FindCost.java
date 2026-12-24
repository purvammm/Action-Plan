import java.util.*;

// Lesson 19.1 · What union by size and path compression buy. The same operations run on four
// versions of union-find, and each counts the parent links it follows (one step = one hop from a
// node to its parent). The counts are exact, so every run prints the same numbers.
public class FindCost {
    static final class Dsu {
        final int[] parent, size;
        final boolean bySize, compress;
        long steps;

        Dsu(int n, boolean bySize, boolean compress) {
            parent = new int[n];
            size = new int[n];
            for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
            this.bySize = bySize;
            this.compress = compress;
        }

        int find(int x) {
            int root = x;
            while (parent[root] != root) { root = parent[root]; steps++; }
            if (compress)
                while (parent[x] != root) { int next = parent[x]; parent[x] = root; x = next; }
            return root;
        }

        void union(int a, int b) {
            int ra = find(a), rb = find(b);
            if (ra == rb) return;
            if (bySize && size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
            if (!bySize) { parent[ra] = rb; size[rb] += size[ra]; }   // naive: a's root under b's root
            else { parent[rb] = ra; size[ra] += size[rb]; }
        }

        int height() {                                    // the longest path to a root, without compressing
            int best = 0;
            for (int i = 0; i < parent.length; i++) {
                int d = 0;
                for (int x = i; parent[x] != x; x = parent[x]) d++;
                best = Math.max(best, d);
            }
            return best;
        }
    }

    static final String[] LABEL = {"naive", "union by size", "path compression", "size + compression"};

    public static void main(String[] args) {
        int n = 1 << 14;                                  // 16 384 elements
        System.out.println("n = " + n);
        System.out.println("A: union(0, k) for k = 1 .. n-1, then find(x) for every x (" + (2 * n - 1) + " operations)");
        for (int v = 0; v < 4; v++) {
            Dsu d = new Dsu(n, v % 2 == 1, v >= 2);
            for (int k = 1; k < n; k++) d.union(0, k);
            int h = d.height();
            for (int x = 0; x < n; x++) d.find(x);
            System.out.printf(Locale.ROOT, "  %-19s height %5d   steps %,11d   per operation %8.2f%n", LABEL[v], h, d.steps, (double) d.steps / (2 * n - 1));
        }
        System.out.println("B: union(i, i + s) for s = 1, 2, 4, ..., then " + n + " finds of the deepest element (" + (2 * n - 1) + " operations)");
        for (int v = 0; v < 4; v++) {
            Dsu d = new Dsu(n, v % 2 == 1, v >= 2);
            for (int s = 1; s < n; s *= 2)
                for (int i = 0; i + s < n; i += 2 * s) d.union(i, i + s);
            int h = d.height(), deepest = 0;
            for (int i = 0, best = -1; i < n; i++) {
                int depth = 0;
                for (int x = i; d.parent[x] != x; x = d.parent[x]) depth++;
                if (depth > best) { best = depth; deepest = i; }
            }
            for (int q = 0; q < n; q++) d.find(deepest);
            System.out.printf(Locale.ROOT, "  %-19s height %5d   steps %,11d   per operation %8.2f%n", LABEL[v], h, d.steps, (double) d.steps / (2 * n - 1));
        }
    }
}
