// Mirror of the array/sieve engine (src/app/widgets/array.js): the sieve of Eratosthenes for the
// primes below n (LeetCode 204 returns how many), as in the reference solution of P0204: each
// prime p crosses out its multiples from p * p, since every smaller multiple has a smaller prime
// factor and is crossed out already. composite is recorded as the set of numbers marked true;
// m is recorded at the first and at the last multiple that each prime crosses out.
// Check: node tools/verify-widgets.mjs --only array/sieve
import java.util.*;

class Sieve {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> primesBelow(in.integer("n")));
    }

    static Set<Integer> marked(boolean[] composite) {
        Set<Integer> out = new TreeSet<>();
        for (int k = 0; k < composite.length; k++) if (composite[k]) out.add(k);
        return out;
    }

    // @code-start
    static List<Integer> primesBelow(int n) {
        boolean[] composite = new boolean[n];
        Steps.after("Start with nothing crossed out", "composite", marked(composite)); // @step
        for (int p = 2; p * p < n; p++) {
            if (composite[p]) {
                Steps.before("Skip a number that is crossed out", "p", p, "composite", marked(composite)); // @step
                continue;
            }
            for (int m = p * p; m < n; m += p) {
                composite[m] = true;
                if (m == p * p) Steps.after("Cross out the multiples of p from p * p", "p", p, "m", m, "composite", marked(composite)); // @step
                if (m != p * p && m + p >= n) Steps.after("Cross out the multiples of p from p * p", "p", p, "m", m, "composite", marked(composite)); // @step
            }
        }
        List<Integer> primes = new ArrayList<>();
        Steps.after("Stop once p * p >= n", "composite", marked(composite), "primes", primes); // @step
        for (int p = 2; p < n; p++) {
            if (!composite[p]) {
                primes.add(p);
            }
        }
        Steps.before("Collect the primes", "composite", marked(composite), "primes", primes); // @step
        return primes;
    }
    // @code-end
}
