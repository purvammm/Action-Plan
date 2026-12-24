import java.util.*;

public class BestStretch {
    // What a node stores: enough to merge two neighbours without looking inside them.
    // sum = total, pre = best sum of a run that starts at the left end, suf = best run that ends
    // at the right end, best = best run anywhere inside (every run is non-empty).
    record Node(long sum, long pre, long suf, long best) {
        static Node leaf(long v) { return new Node(v, v, v, v); }
        static Node merge(Node a, Node b) {
            return new Node(a.sum + b.sum,
                    Math.max(a.pre, a.sum + b.pre),                 // stays left, or takes all of a
                    Math.max(b.suf, b.sum + a.suf),                 // stays right, or takes all of b
                    Math.max(Math.max(a.best, b.best), a.suf + b.pre));   // or crosses the middle
        }
    }

    static Node[] tree;

    static void build(long[] v, int k, int lo, int hi) {
        if (lo == hi) { tree[k] = Node.leaf(v[lo]); return; }
        int mid = lo + (hi - lo) / 2;
        build(v, 2 * k, lo, mid);
        build(v, 2 * k + 1, mid + 1, hi);
        tree[k] = Node.merge(tree[2 * k], tree[2 * k + 1]);
    }

    static void set(int k, int lo, int hi, int i, long value) {
        if (lo == hi) { tree[k] = Node.leaf(value); return; }
        int mid = lo + (hi - lo) / 2;
        if (i <= mid) set(2 * k, lo, mid, i, value); else set(2 * k + 1, mid + 1, hi, i, value);
        tree[k] = Node.merge(tree[2 * k], tree[2 * k + 1]);
    }

    static Node query(int k, int lo, int hi, int l, int r) {    // [l, r] must overlap [lo, hi]
        if (l <= lo && hi <= r) return tree[k];
        int mid = lo + (hi - lo) / 2;
        if (r <= mid) return query(2 * k, lo, mid, l, r);
        if (l > mid) return query(2 * k + 1, mid + 1, hi, l, r);
        return Node.merge(query(2 * k, lo, mid, l, r), query(2 * k + 1, mid + 1, hi, l, r));  // order matters
    }

    static long brute(long[] v, int l, int r) {
        long best = Long.MIN_VALUE;
        for (int i = l; i <= r; i++) { long s = 0; for (int j = i; j <= r; j++) { s += v[j]; best = Math.max(best, s); } }
        return best;
    }

    public static void main(String[] args) {
        // Net revenue of a Rail Saathi route on 8 days, in thousands of rupees (a loss is negative).
        long[] net = {4, -6, 3, 5, -2, 7, -9, 6};
        int n = net.length;
        tree = new Node[4 * n];
        build(net, 1, 0, n - 1);
        System.out.println("net      = " + Arrays.toString(net));
        System.out.println("root     = " + tree[1]);
        System.out.println("best run in days 0..3 = " + query(1, 0, n - 1, 0, 3).best());
        System.out.println("best run in days 1..7 = " + query(1, 0, n - 1, 1, 7).best());
        net[6] = 4;                                              // day 6 is corrected: a profit after all
        set(1, 0, n - 1, 6, 4);
        System.out.println("after day 6 becomes 4: best run in days 0..7 = " + tree[1].best());
        boolean ok = true;
        int checked = 0;
        Random rnd = new Random(24);
        for (int round = 0; round < 200; round++) {
            int i = rnd.nextInt(n);
            net[i] = rnd.nextInt(21) - 10;
            set(1, 0, n - 1, i, net[i]);
            for (int l = 0; l < n; l++) for (int r = l; r < n; r++) { ok &= query(1, 0, n - 1, l, r).best() == brute(net, l, r); checked++; }
        }
        System.out.println("200 random updates, " + checked + " range checks against brute force: " + ok);
    }
}
