import java.util.*;

/**
 * Lesson 20.5 · Kruskal whose union links the two vertices of the edge instead of their roots.
 * On the triangle 0-1 (1), 0-2 (2), 1-2 (3) the second union overwrites parent[0], vertex 1
 * drops out of the group, and the third edge, which closes a cycle, is taken as well.
 */
public class UnionBug {
    public static void main(String[] args) {
        int[][] edges = {{0, 1, 1}, {0, 2, 2}, {1, 2, 3}};
        System.out.println("buggy total " + kruskal(3, edges, false) + ", fixed total " + kruskal(3, edges, true));
    }

    static long kruskal(int n, int[][] edges, boolean linkRoots) {
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        long total = 0;
        for (int[] e : edges) {                         // already sorted by weight
            int a = find(parent, e[0]), b = find(parent, e[1]);
            if (a == b) continue;
            if (linkRoots) parent[a] = b;
            else parent[e[0]] = e[1];                   // the bug: links vertices, not roots
            total += e[2];
        }
        return total;
    }

    static int find(int[] parent, int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }
}
