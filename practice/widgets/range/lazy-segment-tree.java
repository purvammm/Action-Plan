// Mirror of the range/lazy-segment-tree engine (src/app/widgets/range.js): range add and range sum
// with lazy propagation. A node that lies inside the update range takes the whole update at once:
// its sum grows by v times its length and lazy[node] remembers v for its children. A tag is pushed
// down to the two children only when a later update or query has to go below that node. The
// build runs without steps; the hidden field curOp records the running query's "op" on every step.
// Check: node tools/verify-widgets.mjs --only range/lazy-segment-tree
import java.util.*;

class LazySegmentTree {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> process(in.ints("nums"), queries(in.raw("queries"))));
    }

    static String curOp = "";

    static Query[] queries(Object raw) {
        List<?> list = (List<?>) raw;
        Query[] out = new Query[list.size()];
        for (int k = 0; k < out.length; k++) {
            List<?> t = (List<?>) list.get(k);
            out[k] = new Query((String) t.get(0), ((Long) t.get(1)).intValue(), ((Long) t.get(2)).intValue(), t.size() > 3 ? ((Long) t.get(3)).intValue() : 0);
        }
        return out;
    }

    // @code-start
    record Query(String op, int l, int r, int v) { }

    static long[] tree, lazy;
    static int n;

    static List<Long> process(int[] nums, Query[] queries) {
        n = nums.length;
        tree = new long[4 * n];
        lazy = new long[4 * n];
        build(nums, 1, 0, n - 1);
        Steps.after("Build the tree", "tree", tree, "lazy", lazy); // @step
        List<Long> results = new ArrayList<>();
        for (Query q : queries) {
            curOp = q.op(); // @step
            if (q.op().equals("add")) {
                add(1, 0, n - 1, q.l(), q.r(), q.v());
            } else {
                long result = sum(1, 0, n - 1, q.l(), q.r());
                results.add(result);
                Steps.after("Answer the sum", "op", q.op(), "result", result, "results", results, "tree", tree, "lazy", lazy); // @step
            }
        }
        Steps.before("Return the answers", "results", results, "tree", tree, "lazy", lazy); // @step
        return results;
    }

    static void build(int[] nums, int node, int lo, int hi) {
        if (lo == hi) {
            tree[node] = nums[lo];
            return;
        }
        int mid = lo + (hi - lo) / 2;
        build(nums, 2 * node, lo, mid);
        build(nums, 2 * node + 1, mid + 1, hi);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
    }

    static void apply(int node, int lo, int hi, long v) {
        tree[node] += v * (hi - lo + 1);
        lazy[node] += v;
    }

    static void push(int node, int lo, int hi) {
        if (lazy[node] != 0) {
            int mid = lo + (hi - lo) / 2;
            apply(2 * node, lo, mid, lazy[node]);
            apply(2 * node + 1, mid + 1, hi, lazy[node]);
            lazy[node] = 0;
            Steps.after("Push a tag down to the children", "op", curOp, "node", node, "lo", lo, "hi", hi, "tree", tree, "lazy", lazy); // @step
        }
    }

    static void add(int node, int lo, int hi, int l, int r, int v) {
        if (r < lo || hi < l) {
            Steps.before("Add: cover [l, r] with whole nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "v", v, "tree", tree, "lazy", lazy); // @step
            return;
        }
        if (l <= lo && hi <= r) {
            apply(node, lo, hi, v);
            Steps.after("Add: cover [l, r] with whole nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "v", v, "tree", tree, "lazy", lazy); // @step
            return;
        }
        Steps.before("Add: cover [l, r] with whole nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "v", v, "tree", tree, "lazy", lazy); // @step
        push(node, lo, hi);
        int mid = lo + (hi - lo) / 2;
        add(2 * node, lo, mid, l, r, v);
        add(2 * node + 1, mid + 1, hi, l, r, v);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
        Steps.after("Add: recompute the sums on the way up", "op", curOp, "node", node, "lo", lo, "hi", hi, "tree", tree, "lazy", lazy); // @step
    }

    static long sum(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) {
            Steps.before("Sum: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree, "lazy", lazy); // @step
            return 0;
        }
        if (l <= lo && hi <= r) {
            Steps.before("Sum: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree, "lazy", lazy); // @step
            return tree[node];
        }
        Steps.before("Sum: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree, "lazy", lazy); // @step
        push(node, lo, hi);
        int mid = lo + (hi - lo) / 2;
        return sum(2 * node, lo, mid, l, r) + sum(2 * node + 1, mid + 1, hi, l, r);
    }
    // @code-end
}
