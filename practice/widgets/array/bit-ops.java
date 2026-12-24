// Mirror of the array/bit-ops engine (src/app/widgets/array.js): the bits of an int as a strip of
// cells (lessons 2.2 and 26.1). popcount clears the lowest set bit with x & (x - 1) until x is 0
// (Kernighan's count); lowBits isolates the lowest set bit with x & -x and subtracts it; subsets
// walks every subset of the mask x with sub = (sub - 1) & x, from the largest down to the empty
// set. "bits" is Integer.toBinaryString of the value the loop works on: x, or sub in subsets.
// Check: node tools/verify-widgets.mjs --only array/bit-ops
import java.util.*;

class BitOps {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int x = in.integer("x");
            switch (in.str("op")) {
                case "popcount" -> popcount(x);
                case "lowbit" -> lowBits(x);
                case "subsets" -> subsets(x);
                default -> throw new IllegalArgumentException("op must be popcount, lowbit or subsets");
            }
        });
    }

    static String bin(int v) { return Integer.toBinaryString(v); }

    // @code-start
    static int popcount(int x) {
        int count = 0;
        Steps.after("Start the count", "x", x, "bits", bin(x), "count", count); // @step
        while (x != 0) {
            x = x & (x - 1);
            count++;
            Steps.after("Clear the lowest set bit", "x", x, "bits", bin(x), "count", count); // @step
        }
        Steps.before("Return the count", "x", x, "bits", bin(x), "count", count); // @step
        return count;
    }

    static List<Integer> lowBits(int x) {
        List<Integer> lows = new ArrayList<>();
        Steps.after("Start with an empty list", "x", x, "bits", bin(x), "lows", lows); // @step
        while (x != 0) {
            int low = x & -x;
            Steps.after("Isolate the lowest set bit", "x", x, "bits", bin(x), "low", low, "lows", lows); // @step
            lows.add(low);
            x -= low;
            Steps.after("Remove it from x", "x", x, "bits", bin(x), "low", low, "lows", lows); // @step
        }
        Steps.before("Return the set bits", "x", x, "bits", bin(x), "lows", lows); // @step
        return lows;
    }

    static List<Integer> subsets(int x) {
        List<Integer> subs = new ArrayList<>();
        int sub = x;
        Steps.after("Start with the whole mask", "x", x, "sub", sub, "bits", bin(sub), "subs", subs); // @step
        while (sub > 0) {
            subs.add(sub);
            sub = (sub - 1) & x;
            Steps.after("Step down to the next subset", "x", x, "sub", sub, "bits", bin(sub), "subs", subs); // @step
        }
        subs.add(0);
        Steps.after("Add the empty subset", "x", x, "sub", sub, "bits", bin(sub), "subs", subs); // @step
        return subs;
    }
    // @code-end
}
