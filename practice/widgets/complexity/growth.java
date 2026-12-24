// Mirror of the complexity/growth engine (src/app/widgets/complexity.js): operation counts for
// O(log n), O(n), O(n log n), O(n^2) and O(2^n) as n grows by factors of 10. log n is the number of
// halvings that bring n down to 1 (a whole number, so both languages agree); 2^n overflows a double
// to Infinity from n = 1024 on, recorded as the text "Infinity". The engine shows these counts next
// to recorded Java timings of three real solutions (practice/widgets/complexity/Bench.java, saved in
// timings.json); the timings are drawn, not recorded as steps, because they come from one machine.
// Check: node tools/verify-widgets.mjs --only complexity/growth
import java.util.*;

class Growth {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> growth());
    }

    // @code-start
    static void growth() {
        Steps.before("Grow n ten times at a time"); // @step
        for (int n = 10; n <= 1_000_000; n *= 10) {
            int logn = log2(n);
            long linear = n;
            long nlogn = (long) n * logn;
            long quadratic = (long) n * n;
            double exponential = Math.pow(2, n);
            Steps.after("Count the operations at this n", "n", n, "logn", logn, "linear", linear, "nlogn", nlogn, "quadratic", quadratic, "exponential", exponential); // @step
        }
    }

    static int log2(int n) {
        int halvings = 0;
        for (double m = n; m > 1; m /= 2) {
            halvings++;
        }
        return halvings;
    }
    // @code-end
}
