// Try it: four stations in a line, 0 - 1 - 2 - 3, guard costs 1, 5, 5, 1. Every station must have a
// guard or a neighbour with one. The three-state table, children before parents (root 0).
public class GuardsPath {
    public static void main(String[] args) {
        long INF = Long.MAX_VALUE / 4;
        long[] cost = {1, 5, 5, 1};
        int n = cost.length;
        long[] has = new long[n], covered = new long[n], needs = new long[n];
        for (int v = n - 1; v >= 0; v--) {                       // on a line rooted at 0, v's only child is v + 1
            has[v] = cost[v];
            if (v == n - 1) { covered[v] = INF; needs[v] = 0; continue; }
            int c = v + 1;
            has[v] += Math.min(has[c], Math.min(covered[c], needs[c]));
            needs[v] = covered[c];
            covered[v] = has[c];                                 // one child: it must be the one with a guard
        }
        System.out.println("cheapest: " + Math.min(has[0], covered[0]));
    }
}
