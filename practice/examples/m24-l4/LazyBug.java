public class LazyBug {
    static long[] tree, lazy;
    static boolean pushInSum;

    static void apply(int k, int lo, int hi, long v) { tree[k] += v * (hi - lo + 1); lazy[k] += v; }

    static void push(int k, int lo, int hi) {
        if (lazy[k] == 0) return;
        int mid = lo + (hi - lo) / 2;
        apply(2 * k, lo, mid, lazy[k]);
        apply(2 * k + 1, mid + 1, hi, lazy[k]);
        lazy[k] = 0;
    }

    static void add(int k, int lo, int hi, int l, int r, long v) {
        if (r < lo || hi < l) return;
        if (l <= lo && hi <= r) { apply(k, lo, hi, v); return; }
        push(k, lo, hi);
        int mid = lo + (hi - lo) / 2;
        add(2 * k, lo, mid, l, r, v);
        add(2 * k + 1, mid + 1, hi, l, r, v);
        tree[k] = tree[2 * k] + tree[2 * k + 1];
    }

    static long sum(int k, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return tree[k];
        if (pushInSum) push(k, lo, hi);                       // the line the buggy version leaves out
        int mid = lo + (hi - lo) / 2;
        return sum(2 * k, lo, mid, l, r) + sum(2 * k + 1, mid + 1, hi, l, r);
    }

    static long run(boolean withPush) {
        int n = 8;
        tree = new long[4 * n];
        lazy = new long[4 * n];
        pushInSum = withPush;
        add(1, 0, n - 1, 0, 7, 5);                            // the root takes the tag +5
        return sum(1, 0, n - 1, 2, 4);                        // must go below the root
    }

    public static void main(String[] args) {
        System.out.println("sum of 2..4 after adding 5 to 0..7, without push: " + run(false));
        System.out.println("sum of 2..4 after adding 5 to 0..7, with push:    " + run(true));
    }
}
