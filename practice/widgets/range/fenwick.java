// Mirror of the range/fenwick engine (src/app/widgets/range.js): a Fenwick (binary indexed) tree
// with point adds and prefix sums. tree is 1-based: tree[i] holds the sum of the lowbit(i) values
// ending at index i, where lowbit(i) = i & -i is the lowest set bit. add climbs with i += i & -i;
// prefixSum descends with i -= i & -i. "sum i" asks for nums[0] + ... + nums[i] (0-based i).
// The build calls add once per value without steps (the hidden flag tracing is off).
// Check: node tools/verify-widgets.mjs --only range/fenwick
import java.util.*;

class Fenwick {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> process(in.ints("nums"), queries(in.raw("queries"))));
    }

    static boolean tracing;
    static String curOp = "";

    static Query[] queries(Object raw) {
        List<?> list = (List<?>) raw;
        Query[] out = new Query[list.size()];
        for (int k = 0; k < out.length; k++) {
            List<?> t = (List<?>) list.get(k);
            out[k] = new Query((String) t.get(0), ((Long) t.get(1)).intValue(), t.size() > 2 ? ((Long) t.get(2)).intValue() : 0);
        }
        return out;
    }

    // @code-start
    record Query(String op, int i, int delta) { }

    static List<Long> process(int[] nums, Query[] queries) {
        long[] tree = new long[nums.length + 1];
        tracing = false; // @step
        for (int k = 0; k < nums.length; k++) {
            add(tree, k, nums[k]);
        }
        tracing = true; // @step
        Steps.before("Build: add each value", "tree", tree); // @step
        List<Long> results = new ArrayList<>();
        for (Query q : queries) {
            curOp = q.op(); // @step
            if (q.op().equals("add")) {
                add(tree, q.i(), q.delta());
            } else {
                results.add(prefixSum(tree, q.i()));
            }
        }
        Steps.before("Return the answers", "results", results, "tree", tree); // @step
        return results;
    }

    static void add(long[] tree, int i, int delta) {
        for (i++; i < tree.length; i += i & -i) {
            tree[i] += delta;
            if (tracing) Steps.after("Add: climb by the lowest set bit", "op", curOp, "i", i, "lowbit", i & -i, "delta", delta, "tree", tree); // @step
        }
    }

    static long prefixSum(long[] tree, int i) {
        long sum = 0;
        for (i++; i > 0; i -= i & -i) {
            sum += tree[i];
            Steps.after("Sum: descend by the lowest set bit", "op", curOp, "i", i, "lowbit", i & -i, "sum", sum, "tree", tree); // @step
        }
        return sum;
    }
    // @code-end
}
