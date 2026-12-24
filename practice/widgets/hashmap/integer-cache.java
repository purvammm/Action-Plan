// Mirror of the hashmap/integer-cache engine (src/app/widgets/hashmap.js): autoboxing calls
// Integer.valueOf, which returns the shared objects of java.lang.Integer.IntegerCache for values
// from -128 to 127 (JDK 21 source: low = -128, high = 127 unless -XX:AutoBoxCacheMax or the
// property java.lang.Integer.IntegerCache.high raises it) and a new Integer otherwise. So ==
// on two boxes compares identity: true inside the cache, false outside it. The values recorded
// here are the real results of == and equals in the JVM that runs this file (the verifier runs
// it without those flags, so the JavaScript engine's -128..127 rule is checked against it).
// Check: node tools/verify-widgets.mjs --only hashmap/integer-cache
import java.util.*;

class IntegerCache {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> compare(in.ints("values")));
    }

    // @code-start
    static void compare(int[] values) {
        Steps.before("Box each value twice", "values", values); // @step
        for (int v : values) {
            Integer a = v;
            Integer b = Integer.valueOf(v);
            boolean sameObject = a == b, sameValue = a.equals(b);
            Steps.after("Compare the boxes", "v", v, "a", a, "b", b, "sameObject", sameObject, "sameValue", sameValue); // @step
        }
    }
    // @code-end
}
