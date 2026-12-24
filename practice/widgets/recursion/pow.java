// Mirror of the recursion/pow engine (src/app/widgets/recursion.js): fast exponentiation by
// halving (LeetCode 50), as in the reference solution of P0050: widen n to a long before
// negating it, turn x^-e into (1/x)^e, then power(x, e) makes one recursive call on e / 2.
// Frame labels leave x out (it is the same in every power frame); the variables show it.
// Check: node tools/verify-widgets.mjs --only recursion/pow
import java.util.*;

class Pow {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            myPow(in.number("x"), in.integer("n"));
        });
    }

    // @code-start
    static double myPow(double x, int n) {
        enter("myPow(x, " + n + ")"); // @step
        long e = n;
        Steps.after("Widen n to a long", "x", x, "n", n, "e", e, "stack", frames); // @step
        if (e < 0) {
            x = 1 / x;
            e = -e;
            Steps.after("Make the exponent positive", "x", x, "n", n, "e", e, "stack", frames); // @step
        }
        return power(x, e);
    }

    static double power(double x, long e) {
        enter("power(x, " + e + ")"); Steps.after("Make the call", "x", x, "e", e, "stack", frames); // @step
        if (e == 0) {
            Steps.before("Return the base case", "x", x, "e", e, "returns", 1.0, "stack", frames); leave(); // @step
            return 1.0;
        }
        double half = power(x, e / 2);
        if (e % 2 == 0) {
            Steps.before("Square the half", "x", x, "e", e, "half", half, "returns", half * half, "stack", frames); leave(); // @step
            return half * half;
        }
        Steps.before("Square the half", "x", x, "e", e, "half", half, "returns", half * half * x, "stack", frames); leave(); // @step
        return half * half * x;
    }
    // @code-end
}
