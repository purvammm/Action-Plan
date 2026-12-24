// Mirror of the array/kmp-prefix engine (src/app/widgets/array.js): the KMP prefix function, as in
// prefixFunction of the reference solution of P0028. pi[i] is the length of the longest proper
// prefix of s[0..i] that is also a suffix of it; on a mismatch k falls back along the chain
// k = pi[k - 1]. pi[n - 1] alone answers LeetCode 1392 (the longest happy prefix).
// Check: node tools/verify-widgets.mjs --only array/kmp-prefix
class KmpPrefix {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> prefixFunction(in.str("s")));
    }

    // @code-start
    static int[] prefixFunction(String s) {
        int[] pi = new int[s.length()];
        int k = 0;
        Steps.after("Start with k = 0", "k", k, "pi", pi); // @step
        for (int i = 1; i < s.length(); i++) {
            while (k > 0 && s.charAt(i) != s.charAt(k)) {
                k = pi[k - 1];
                Steps.after("Fall back along the chain", "i", i, "k", k, "pi", pi); // @step
            }
            if (s.charAt(i) == s.charAt(k)) {
                k++;
            }
            pi[i] = k;
            Steps.after("Extend the match and set pi[i]", "i", i, "k", k, "pi", pi); // @step
        }
        Steps.before("Return pi", "k", k, "pi", pi); // @step
        return pi;
    }
    // @code-end
}
