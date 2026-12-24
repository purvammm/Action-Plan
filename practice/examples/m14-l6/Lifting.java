// Lesson 14.6 · Go deeper: binary lifting. up[j][v] is the 2^j-th ancestor of v (or -1), built from
// up[j][v] = up[j-1][up[j-1][v]]. A k-th ancestor jumps by the set bits of k; an LCA lifts the
// deeper node to the other's depth, then lifts both while their ancestors differ. Checked against
// walking up one parent at a time on a random tree. Run: java --source 21 Lifting.java
import java.util.*;

public class Lifting {
    public static void main(String[] args) {
        int n = 2000;
        Random rnd = new Random(14);
        int[] parent = new int[n], depth = new int[n];
        parent[0] = -1;
        for (int v = 1; v < n; v++) {                     // each new station hangs below an earlier one
            parent[v] = rnd.nextInt(v);
            depth[v] = depth[parent[v]] + 1;
        }
        int levels = 1;
        while ((1 << levels) < n) levels++;
        int[][] up = new int[levels][n];
        up[0] = parent.clone();
        for (int j = 1; j < levels; j++)
            for (int v = 0; v < n; v++)
                up[j][v] = up[j - 1][v] < 0 ? -1 : up[j - 1][up[j - 1][v]];

        int agree = 0, queries = 10_000;
        for (int t = 0; t < queries; t++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (lca(a, b, up, depth) == walkUp(a, b, parent, depth)) agree++;
        }
        int deepest = 0;
        for (int v = 0; v < n; v++) if (depth[v] > depth[deepest]) deepest = v;
        int k = depth[deepest] / 2;
        int jumped = kthAncestor(deepest, k, up), walked = deepest;
        for (int i = 0; i < k; i++) walked = parent[walked];
        System.out.println("table: " + levels + " levels x " + n + " stations, deepest station at depth " + depth[deepest]);
        System.out.println("lca agrees with walking up on " + agree + " of " + queries + " queries");
        System.out.println(k + "th ancestor of station " + deepest + ": jumping " + jumped + ", walking " + walked);
    }

    static int kthAncestor(int v, int k, int[][] up) {
        for (int j = 0; v >= 0 && j < up.length; j++) if ((k >> j & 1) == 1) v = up[j][v];
        return v;
    }

    static int lca(int a, int b, int[][] up, int[] depth) {
        if (depth[a] < depth[b]) { int t = a; a = b; b = t; }
        a = kthAncestor(a, depth[a] - depth[b], up);      // same depth now
        if (a == b) return a;
        for (int j = up.length - 1; j >= 0; j--)
            if (up[j][a] != up[j][b]) { a = up[j][a]; b = up[j][b]; }   // stay below the junction
        return up[0][a];
    }

    static int walkUp(int a, int b, int[] parent, int[] depth) {
        while (depth[a] > depth[b]) a = parent[a];
        while (depth[b] > depth[a]) b = parent[b];
        while (a != b) { a = parent[a]; b = parent[b]; }
        return a;
    }
}
