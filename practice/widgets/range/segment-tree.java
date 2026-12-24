// Mirror of the range/segment-tree engine (src/app/widgets/range.js): a recursive segment tree for
// range sums with point updates. Node 1 covers [0, n - 1]; node k has children 2k and 2k + 1, which
// split its range at mid. An update walks one root-to-leaf path and recomputes the sums on the way
// back up; a query splits [l, r] into O(log n) nodes that lie inside it, returning 0 for nodes
// outside it. The build runs without steps. The hidden field curOp records the running query's
// "op" on every step; tree is recorded whole (4n entries, unused ones 0).
// Check: node tools/verify-widgets.mjs --only range/segment-tree
import java.util.*;

class SegmentTree {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> process(in.ints("nums"), queries(in.raw("queries"))));
    }

    static String curOp = "";

    static Query[] queries(Object raw) {
        List<?> list = (List<?>) raw;
        Query[] out = new Query[list.size()];
        for (int k = 0; k < out.length; k++) {
            List<?> t = (List<?>) list.get(k);
            out[k] = new Query((String) t.get(0), ((Long) t.get(1)).intValue(), ((Long) t.get(2)).intValue());
        }
        return out;
    }

    // @code-start
    record Query(String op, int a, int b) { }

    static long[] tree;
    static int n;

    static List<Long> process(int[] nums, Query[] queries) {
        n = nums.length;
        tree = new long[4 * n];
        build(nums, 1, 0, n - 1);
        Steps.after("Build the tree", "tree", tree); // @step
        List<Long> results = new ArrayList<>();
        for (Query q : queries) {
            curOp = q.op(); // @step
            if (q.op().equals("set")) {
                update(1, 0, n - 1, q.a(), q.b());
            } else {
                long result = query(1, 0, n - 1, q.a(), q.b());
                results.add(result);
                Steps.after("Answer the query", "op", q.op(), "result", result, "results", results, "tree", tree); // @step
            }
        }
        Steps.before("Return the answers", "results", results, "tree", tree); // @step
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

    static void update(int node, int lo, int hi, int i, int value) {
        if (lo == hi) {
            tree[node] = value;
            Steps.after("Update: walk down to the leaf", "op", curOp, "node", node, "lo", lo, "hi", hi, "i", i, "value", value, "tree", tree); // @step
            return;
        }
        int mid = lo + (hi - lo) / 2;
        Steps.before("Update: walk down to the leaf", "op", curOp, "node", node, "lo", lo, "hi", hi, "mid", mid, "i", i, "value", value, "tree", tree); // @step
        if (i <= mid) {
            update(2 * node, lo, mid, i, value);
        } else {
            update(2 * node + 1, mid + 1, hi, i, value);
        }
        tree[node] = tree[2 * node] + tree[2 * node + 1];
        Steps.after("Update: recompute the sums on the way up", "op", curOp, "node", node, "lo", lo, "hi", hi, "i", i, "value", value, "tree", tree); // @step
    }

    static long query(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) {
            Steps.before("Query: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree); // @step
            return 0;
        }
        if (l <= lo && hi <= r) {
            Steps.before("Query: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree); // @step
            return tree[node];
        }
        Steps.before("Query: split [l, r] into nodes", "op", curOp, "node", node, "lo", lo, "hi", hi, "l", l, "r", r, "tree", tree); // @step
        int mid = lo + (hi - lo) / 2;
        return query(2 * node, lo, mid, l, r) + query(2 * node + 1, mid + 1, hi, l, r);
    }
    // @code-end
}
